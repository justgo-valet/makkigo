import "server-only";

import type {
  LuckyAttemptResult,
  LuckyTicketScratch,
} from "@/libs/luckyScratch/contracts";

// 발렛 기사 행운 스크래치 자격 · 칸 상태(저장하지 않고 조회할 때 계산) → docs/planning/lucky-scratch.md#발렛-기사-이벤트
// 결과 · 수량 · 하루 장수 · 멱등은 packages/database 의 drawLuckyScratch 가 지킨다.

interface AgentScratchSession {
  status: string;
  parkedAt: Date | null;
  parkedById: number | null;
  ticketVersionId: number | null;
}

type AgentScratchCheck =
  | { ok: true; parkedAt: Date }
  | { ok: false; reason: "NOT_MY_PARKING" | "NOT_PARKED" | "NO_TICKET" };

// 그 세션을 주차한 요원이고, 주차가 끝났고(취소 아님), 티켓이 발급됐는가. 고객이 비회원이어도 된다.
const checkAgentScratchSession = (session: AgentScratchSession, staffId: number): AgentScratchCheck => {
  if (session.parkedById !== staffId) return { ok: false, reason: "NOT_MY_PARKING" };
  if (!session.parkedAt || session.status === "ARRIVING" || session.status === "CANCELLED") {
    return { ok: false, reason: "NOT_PARKED" };
  }
  if (session.ticketVersionId === null) return { ok: false, reason: "NO_TICKET" };
  return { ok: true, parkedAt: session.parkedAt };
};

interface AgentEventWindow {
  startsAt: Date;
  endsAt: Date;
  merchantScope: "ALL" | "SELECTED";
  merchantIds: number[];
}

// findLuckyEventAt 과 같은 판단(주차 시각이 기간 안 · 업체가 대상)을 메모리에서 — 목록용
const isAgentEventFor = (event: AgentEventWindow, merchantId: number | null, parkedAt: Date) =>
  merchantId !== null &&
  event.startsAt <= parkedAt &&
  parkedAt < event.endsAt &&
  (event.merchantScope === "ALL" || event.merchantIds.includes(merchantId));

// 다음에 긁을 시도: 처음이면 1, 마지막이 "한 번 더" 이고 max_retries 안이면 그다음, 아니면 없음
const nextLuckyAttempt = (results: Pick<LuckyAttemptResult, "attempt" | "outcome">[], maxRetries: number) => {
  const last = results.at(-1);
  if (!last) return 1;
  return last.outcome === "RETRY" && last.attempt <= maxRetries ? last.attempt + 1 : null;
};

interface TicketScratchInput {
  event: { id: number; endsAt: Date; maxRetries: number; dailyLimitPerPerson: number | null };
  results: LuckyAttemptResult[];
  now: Date;
  // 이 기사가 오늘(한국 시간) 이 이벤트에서 새로 긁은 티켓 수
  todayUsed: number;
  soldOut: boolean;
}

const buildTicketScratch = ({ event, results, now, todayUsed, soldOut }: TicketScratchInput): LuckyTicketScratch => {
  const sorted = [...results].sort((a, b) => a.attempt - b.attempt);
  const nextAttempt = nextLuckyAttempt(sorted, event.maxRetries);
  const base = { eventId: event.id, results: sorted, nextAttempt };
  if (nextAttempt === null) return { ...base, status: "DONE", canScratch: false, closedReason: null };
  if (now >= event.endsAt) return { ...base, status: "CLOSED", canScratch: false, closedReason: "ENDED" };
  if (soldOut) return { ...base, status: "CLOSED", canScratch: false, closedReason: "SOLD_OUT" };
  if (nextAttempt === 1 && event.dailyLimitPerPerson !== null && todayUsed >= event.dailyLimitPerPerson) {
    return { ...base, status: "LIMIT", canScratch: false, closedReason: null };
  }
  return { ...base, status: "READY", canScratch: true, closedReason: null };
};

const kstFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const formatKst = (at: Date) => {
  const part = Object.fromEntries(kstFormat.formatToParts(at).map(({ type, value }) => [type, value]));
  return `${part.year}.${part.month}.${part.day} ${part.hour}:${part.minute}`;
};

const MERCHANT_NAMES_SHOWN = 3;

const formatMerchantScope = (merchantNames: string[] | null) => {
  if (merchantNames === null) return "마끼고 제휴 스토어";
  if (merchantNames.length <= MERCHANT_NAMES_SHOWN) return merchantNames.join(", ");
  return `${merchantNames.slice(0, MERCHANT_NAMES_SHOWN).join(", ")} 외 ${merchantNames.length - MERCHANT_NAMES_SHOWN}곳`;
};

interface RulesInput {
  rulesText: string;
  startsAt: Date;
  endsAt: Date;
  merchantNames: string[] | null;
  dailyLimit: number | null;
}

// 어드민이 쓴 유의사항의 {기간} · {대상 업체} · {하루 장수} 를 이벤트 값으로 바꾼다(한 줄이 한 항목)
const renderLuckyRules = ({ rulesText, startsAt, endsAt, merchantNames, dailyLimit }: RulesInput) =>
  rulesText
    .replaceAll("{기간}", `${formatKst(startsAt)} ~ ${formatKst(endsAt)}`)
    .replaceAll("{대상 스토어}", formatMerchantScope(merchantNames))
    .replaceAll("{하루 장수}", dailyLimit === null ? "제한 없이 여러 " : String(dailyLimit))
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

export { buildTicketScratch, checkAgentScratchSession, isAgentEventFor, nextLuckyAttempt, renderLuckyRules };
export type { AgentScratchCheck, AgentScratchSession };
