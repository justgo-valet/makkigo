import "server-only";
import { luckyKstDayRange } from "database";

import type {
  LuckyPrizeSummary,
  TicketScratch,
  TicketScratchAttempt,
} from "@/libs/luckyScratch/contracts/luckyScratch";
import type { ValetSessionStatus } from "database";

// 긁을 수 있는 티켓 규칙(저장하지 않고 조회할 때 계산) → docs/planning/lucky-scratch.md "긁을 수 있는 티켓"

type ScratchSessionInput = {
  id: number;
  merchantId: number | null;
  parkedAt: Date | null;
  status: ValetSessionStatus;
  ticketVersionId: number | null;
};

type ScratchCandidate = ScratchSessionInput & { merchantId: number; parkedAt: Date };

type ScratchEventInput = {
  id: number;
  startsAt: Date;
  endsAt: Date;
  merchantScope: "ALL" | "SELECTED";
  merchantIds: number[];
};

// 티켓이 있고 주차가 끝났고 취소되지 않은 세션만 후보(업체 없이 주차한 차는 티켓이 없음)
const isScratchCandidate = (session: ScratchSessionInput): session is ScratchCandidate =>
  session.merchantId !== null &&
  session.parkedAt !== null &&
  session.ticketVersionId !== null &&
  session.status !== "CANCELLED";

// 주차 시각에 진행 중이고 그 업체가 대상인 이벤트. 시작이 늦은 이벤트 먼저(findLuckyEventAt 과 같은 순서)
const matchLuckyEvent = <Event extends ScratchEventInput>(
  events: Event[],
  merchantId: number,
  parkedAt: Date,
): Event | null =>
  [...events]
    .sort((left, right) => right.startsAt.getTime() - left.startsAt.getTime())
    .find(
      (event) =>
        event.startsAt <= parkedAt &&
        parkedAt < event.endsAt &&
        (event.merchantScope === "ALL" || event.merchantIds.includes(merchantId)),
    ) ?? null;

// 같은 회원 · 같은 업체 · 같은 날(한국 시간)에 가장 먼저 주차된 세션인가. 같은 시각이면 id 가 작은 쪽
const isFirstSessionOfDay = (
  session: { id: number; merchantId: number; parkedAt: Date },
  sameUserSessions: { id: number; merchantId: number | null; parkedAt: Date | null }[],
) => {
  const day = luckyKstDayRange(session.parkedAt);
  return !sameUserSessions.some(
    (other) =>
      other.id !== session.id &&
      other.merchantId === session.merchantId &&
      other.parkedAt !== null &&
      other.parkedAt >= day.start &&
      other.parkedAt < day.end &&
      (other.parkedAt < session.parkedAt ||
        (other.parkedAt.getTime() === session.parkedAt.getTime() && other.id < session.id)),
  );
};

const NO_TICKET_SCRATCH: TicketScratch = {
  status: "NONE",
  eventId: null,
  endsAt: null,
  prizes: [],
  attempts: [],
  canScratch: false,
  nextAttempt: null,
  closedReason: null,
};

// 이벤트 · 기록된 시도로 티켓의 긁는 칸 상태를 만든다.
// - 다음 시도: 첫 시도 전이면 1, 마지막이 "한 번 더" 면 그다음
// - 끝난 이벤트에서 한 번도 긁지 않은 칸은 사라짐(NONE), 긁은 적이 있으면 결과는 계속 보임
// - 상품이 모두 나갔으면 칸을 만들지 않고 "상품이 모두 나갔어요"
const summarizeTicketScratch = (input: {
  event: { id: number; endsAt: Date };
  prizes: LuckyPrizeSummary[];
  attempts: TicketScratchAttempt[];
  soldOut: boolean;
  now: Date;
}): TicketScratch => {
  const attempts = [...input.attempts].sort((left, right) => left.attempt - right.attempt);
  const last = attempts.at(-1);
  const nextAttempt = !last ? 1 : last.outcome === "RETRY" ? last.attempt + 1 : null;
  const ended = input.now >= input.event.endsAt;
  const closedReason =
    nextAttempt === null ? null : ended ? "ENDED" : input.soldOut ? "SOLD_OUT" : null;
  const canScratch = nextAttempt !== null && closedReason === null;
  if (attempts.length === 0 && ended) return NO_TICKET_SCRATCH;
  return {
    status: canScratch ? "READY" : "DONE",
    eventId: input.event.id,
    endsAt: input.event.endsAt.toISOString(),
    prizes: input.prizes,
    attempts,
    canScratch,
    nextAttempt: canScratch ? nextAttempt : null,
    closedReason,
  };
};

export {
  isFirstSessionOfDay,
  isScratchCandidate,
  matchLuckyEvent,
  NO_TICKET_SCRATCH,
  summarizeTicketScratch,
};
export type { ScratchCandidate, ScratchEventInput, ScratchSessionInput };
