import "server-only";

import { drawLuckyScratch, findLuckyEventAt, prisma } from "database";

import { prizeSummarySelect, toPrizeSummary } from "./agentLuckyData";
import { checkAgentScratchSession } from "./agentScratchRules";

import type { ScratchResponse } from "@/libs/luckyScratch/contracts";

type ScratchAgentTicketError =
  | "SESSION_NOT_FOUND"
  | "NOT_ELIGIBLE"
  | "EVENT_ENDED"
  | "ATTEMPT_MISMATCH"
  | "DAILY_LIMIT"
  | "SOLD_OUT";

type ScratchAgentTicketResult = { ok: true; result: ScratchResponse } | { ok: false; reason: ScratchAgentTicketError };

const DRAW_FAILURES = {
  EVENT_NOT_FOUND: "NOT_ELIGIBLE",
  EVENT_ENDED: "EVENT_ENDED",
  ATTEMPT_NOT_OPEN: "ATTEMPT_MISMATCH",
  DAILY_LIMIT: "DAILY_LIMIT",
  SOLD_OUT: "SOLD_OUT",
} as const satisfies Record<string, ScratchAgentTicketError>;

// 내가 주차를 완료한 티켓을 기사 이벤트로 긁는다(결과는 처음 긁을 때 서버가 정함 · 같은 attempt 는 같은 결과)
const scratchAgentTicket = async (
  input: { staffId: number; valetSessionId: number; attempt: number; imageBaseUrl: string },
  options: { now?: Date; rand?: (max: number) => number } = {},
): Promise<ScratchAgentTicketResult> => {
  const { staffId, valetSessionId, attempt, imageBaseUrl } = input;
  const session = await prisma.valetSession.findUnique({
    where: { id: valetSessionId },
    select: { status: true, parkedAt: true, parkedById: true, ticketVersionId: true, merchantId: true },
  });
  // 남의 세션은 있는지도 알리지 않는다
  if (!session || session.parkedById !== staffId) return { ok: false, reason: "SESSION_NOT_FOUND" };
  const check = checkAgentScratchSession(session, staffId);
  if (!check.ok || session.merchantId === null) return { ok: false, reason: "NOT_ELIGIBLE" };

  const event = await findLuckyEventAt(prisma, "AGENT", session.merchantId, check.parkedAt);
  if (!event) return { ok: false, reason: "NOT_ELIGIBLE" };

  const drawn = await drawLuckyScratch(
    prisma,
    { eventId: event.id, valetSessionId, attempt, actor: { audience: "AGENT", staffId } },
    options,
  );
  if (!drawn.ok) return { ok: false, reason: DRAW_FAILURES[drawn.reason] };

  const { scratch } = drawn;
  const prize =
    scratch.prizeId === null
      ? null
      : await prisma.luckyPrize.findUnique({ where: { id: scratch.prizeId }, select: prizeSummarySelect });

  return {
    ok: true,
    result: {
      scratchId: scratch.id,
      attempt: scratch.attempt,
      outcome: scratch.outcome,
      prizeId: scratch.prizeId,
      symbols: scratch.symbols,
      prize: prize ? toPrizeSummary(imageBaseUrl, prize) : null,
      canRetry: scratch.outcome === "RETRY" && scratch.attempt <= event.maxRetries,
    },
  };
};

export { scratchAgentTicket };
export type { ScratchAgentTicketError, ScratchAgentTicketResult };
