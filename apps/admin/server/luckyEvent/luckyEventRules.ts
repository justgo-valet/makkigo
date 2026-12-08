import { luckyEventPhase, MAX_LUCKY_PRIZES, PPM_TOTAL } from "@/libs/luckyEvent/contracts";

import type { LuckyEventInput, LuckyPrizeInput } from "@/libs/luckyEvent/contracts";

// 이벤트 · 상품을 바꿀 수 있는지 판단하는 규칙(DB 없이 테스트할 수 있게 분리)
// 시작한 뒤에는 참여 중인 회원에게 공정하도록 확률 · 대상 업체 · 한 번 더 설정을 바꾸지 못하고
// 수량만 늘릴 수 있다. 끝난 이벤트는 읽기만.
// 시작 시각은 지금 이후만(시작 전에 상품을 넣을 수 있게). 상품 없이 시작된 이벤트만은 상품을 더할 수 있다.

type LuckyRuleError =
  | "EVENT_ENDED"
  | "EVENT_PAST_END"
  | "EVENT_PAST_START"
  | "EVENT_LOCKED_FIELD"
  | "PROBABILITY_OVER"
  | "PRIZES_LOCKED"
  | "QUANTITY_DECREASE"
  | "QUANTITY_BELOW_WON"
  | "TOO_MANY_PRIZES"
  | "PRIZES_REQUIRED"
  | "LAST_PRIZE";

type StoredEvent = {
  audience: LuckyEventInput["audience"];
  dailyLimitPerPerson: number | null;
  startsAt: Date;
  endsAt: Date;
  merchantScope: LuckyEventInput["merchantScope"];
  merchantIds: number[];
  retryProbabilityPpm: number;
};

type StoredPrize = {
  totalQuantity: number;
  dailyQuantity: number | null;
  probabilityPpm: number;
  wonCount: number;
};

const sameIds = (left: number[], right: number[]) => {
  const a = [...new Set(left)].sort((x, y) => x - y);
  const b = [...new Set(right)].sort((x, y) => x - y);
  return a.length === b.length && a.every((id, index) => id === b[index]);
};

// 이벤트는 상품과 함께 만든다: 상품 1~10개, 상품 확률 합 + 한 번 더 확률 ≤ 100%
const checkEventCreate = (
  input: LuckyEventInput,
  prizes: { probabilityPpm: number }[],
  now: Date,
): LuckyRuleError | null => {
  if (input.endsAt <= now) return "EVENT_PAST_END";
  if (input.startsAt <= now) return "EVENT_PAST_START";
  if (prizes.length === 0) return "PRIZES_REQUIRED";
  if (prizes.length > MAX_LUCKY_PRIZES) return "TOO_MANY_PRIZES";
  const sum = prizes.reduce((total, prize) => total + prize.probabilityPpm, 0);
  return sum + input.retryProbabilityPpm > PPM_TOTAL ? "PROBABILITY_OVER" : null;
};

const checkEventUpdate = (
  stored: StoredEvent,
  input: LuckyEventInput,
  prizePpmSum: number,
  now: Date,
): LuckyRuleError | null => {
  const phase = luckyEventPhase(stored, now);
  if (phase === "ENDED") return "EVENT_ENDED";
  if (input.endsAt <= now) return "EVENT_PAST_END";
  // 상품 · 확률이 대상에 맞춰져 있으므로 대상은 만든 뒤 바꿀 수 없다
  if (input.audience !== stored.audience) return "EVENT_LOCKED_FIELD";
  // 시작 전 이벤트의 시작 시각을 지난 시각으로 당기면 상품을 넣기 전에 시작돼 버린다
  if (phase === "UPCOMING" && input.startsAt <= now) return "EVENT_PAST_START";
  if (phase === "LIVE") {
    const locked =
      input.startsAt.getTime() !== stored.startsAt.getTime() ||
      input.merchantScope !== stored.merchantScope ||
      (input.merchantScope === "SELECTED" && !sameIds(input.merchantIds, stored.merchantIds)) ||
      input.retryProbabilityPpm !== stored.retryProbabilityPpm ||
      input.dailyLimitPerPerson !== stored.dailyLimitPerPerson;
    if (locked) return "EVENT_LOCKED_FIELD";
  }
  if (prizePpmSum + input.retryProbabilityPpm > PPM_TOTAL) return "PROBABILITY_OVER";
  return null;
};

const checkPrizeCreate = (
  event: { startsAt: Date; endsAt: Date; retryProbabilityPpm: number },
  otherPrizes: { probabilityPpm: number }[],
  input: LuckyPrizeInput,
  now: Date,
): LuckyRuleError | null => {
  const phase = luckyEventPhase(event, now);
  if (phase === "ENDED") return "EVENT_ENDED";
  // 상품 없이 시작된 이벤트는 모두 꽝이 되므로 첫 상품은 더할 수 있게 둔다
  if (phase === "LIVE" && otherPrizes.length > 0) return "PRIZES_LOCKED";
  if (otherPrizes.length >= MAX_LUCKY_PRIZES) return "TOO_MANY_PRIZES";
  const sum = otherPrizes.reduce((total, prize) => total + prize.probabilityPpm, 0);
  if (sum + input.probabilityPpm + event.retryProbabilityPpm > PPM_TOTAL) return "PROBABILITY_OVER";
  return null;
};

const checkPrizeUpdate = (
  event: { startsAt: Date; endsAt: Date; retryProbabilityPpm: number },
  otherPrizes: { probabilityPpm: number }[],
  stored: StoredPrize,
  input: LuckyPrizeInput,
  now: Date,
): LuckyRuleError | null => {
  const phase = luckyEventPhase(event, now);
  if (phase === "ENDED") return "EVENT_ENDED";
  if (input.totalQuantity < stored.wonCount) return "QUANTITY_BELOW_WON";
  if (phase === "LIVE") {
    if (input.probabilityPpm !== stored.probabilityPpm) return "EVENT_LOCKED_FIELD";
    if (input.totalQuantity < stored.totalQuantity) return "QUANTITY_DECREASE";
    const dailyTightened =
      input.dailyQuantity !== null && (stored.dailyQuantity === null || input.dailyQuantity < stored.dailyQuantity);
    if (dailyTightened) return "QUANTITY_DECREASE";
  }
  const sum = otherPrizes.reduce((total, prize) => total + prize.probabilityPpm, 0);
  if (sum + input.probabilityPpm + event.retryProbabilityPpm > PPM_TOTAL) return "PROBABILITY_OVER";
  return null;
};

const checkPrizeDelete = (event: { startsAt: Date; endsAt: Date }, wonCount: number, otherPrizeCount: number, now: Date) => {
  const phase = luckyEventPhase(event, now);
  if (phase === "ENDED") return "EVENT_ENDED" as const;
  if (phase === "LIVE" || wonCount > 0) return "PRIZES_LOCKED" as const;
  // 마지막 상품을 지우면 모두 꽝이 되므로 남긴다(바꾸려면 수정)
  if (otherPrizeCount === 0) return "LAST_PRIZE" as const;
  return null;
};

const checkEventDelete = (event: { startsAt: Date; endsAt: Date }, now: Date) =>
  luckyEventPhase(event, now) === "UPCOMING" ? null : ("EVENT_STARTED" as const);

// 상품은 그 발렛이 출차 완료된 뒤에만 "보냄"(가짜 주차 방지)
const checkDeliveryUpdate = (status: string, sessionStatus: string) =>
  status === "SENT" && sessionStatus !== "COMPLETED" ? ("SESSION_NOT_COMPLETED" as const) : null;

const LUCKY_RULE_MESSAGES: Record<LuckyRuleError | "EVENT_STARTED" | "EVENT_OVERLAP", string> = {
  EVENT_ENDED: "끝난 이벤트는 고칠 수 없어요.",
  EVENT_PAST_END: "끝 시각이 이미 지났어요. 앞으로의 시각을 골라 주세요.",
  EVENT_PAST_START: "시작 시각은 지금 이후로 골라 주세요. 시작 전에 상품을 넣어야 해요.",
  EVENT_LOCKED_FIELD: "대상(고객 / 발렛 기사)은 만든 뒤 바꿀 수 없고, 시작한 이벤트는 시작 시각 · 대상 스토어 · 한 번 더 확률 · 하루 장수를 바꿀 수 없어요.",
  PROBABILITY_OVER: "상품 확률과 한 번 더 확률을 합해 100%를 넘을 수 없어요.",
  PRIZES_LOCKED: "시작한 이벤트는 상품을 더하거나 지울 수 없어요(상품이 하나도 없을 때만 더할 수 있어요). 당첨이 나온 상품도 지울 수 없어요.",
  QUANTITY_DECREASE: "시작한 이벤트는 수량을 줄일 수 없어요. 늘리기만 할 수 있어요.",
  QUANTITY_BELOW_WON: "이미 당첨된 수보다 적게 정할 수 없어요.",
  TOO_MANY_PRIZES: `상품은 이벤트마다 ${MAX_LUCKY_PRIZES}개까지예요.`,
  PRIZES_REQUIRED: "상품을 하나 이상 더해 주세요. 상품이 없으면 긁는 사람 모두 꽝이에요.",
  LAST_PRIZE: "마지막 상품은 지울 수 없어요. 상품이 없으면 모두 꽝이에요. 바꾸려면 수정해 주세요.",
  EVENT_STARTED: "시작한 이벤트는 지울 수 없어요.",
  EVENT_OVERLAP: "같은 대상(고객 / 발렛 기사)에 기간이 겹치는 이벤트가 있어요. 대상마다 한 번에 하나만 진행할 수 있어요.",
};

export {
  checkDeliveryUpdate,
  checkEventCreate,
  checkEventDelete,
  checkEventUpdate,
  checkPrizeCreate,
  checkPrizeDelete,
  checkPrizeUpdate,
  LUCKY_RULE_MESSAGES,
};
export type { LuckyRuleError, StoredEvent, StoredPrize };
