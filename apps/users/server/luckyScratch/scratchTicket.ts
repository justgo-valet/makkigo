import "server-only";
import { drawLuckyScratch, prisma } from "database";

import { findTicketScratches } from "@/server/luckyScratch/findTicketScratches";

import type {
  ScratchErrorCode,
  ValetSessionScratchResponse,
} from "@/libs/luckyScratch/contracts/luckyScratch";

type ScratchTicketResult =
  | { ok: true; scratch: ValetSessionScratchResponse; replay: boolean }
  | { ok: false; reason: ScratchErrorCode };

const DRAW_FAILURES = {
  EVENT_NOT_FOUND: "NOT_ELIGIBLE",
  EVENT_ENDED: "EVENT_ENDED",
  ATTEMPT_NOT_OPEN: "ATTEMPT_MISMATCH",
  DAILY_LIMIT: "DAILY_LIMIT",
  SOLD_OUT: "SOLD_OUT",
} as const satisfies Record<string, ScratchErrorCode>;

// 내 티켓의 긁는 칸 한 번(attempt)을 긁는다. 자격은 여기서, 결과 · 수량 · 멱등은 drawLuckyScratch 가 지킨다.
const scratchTicket = async (
  userId: number,
  valetSessionId: number,
  attempt: number,
  options: { now?: Date; rand?: (max: number) => number } = {},
): Promise<ScratchTicketResult> => {
  const now = options.now ?? new Date();
  const session = await prisma.valetSession.findFirst({
    where: { id: valetSessionId, userId },
    select: { id: true, merchantId: true, parkedAt: true, status: true, ticketVersionId: true },
  });
  if (!session) return { ok: false, reason: "SESSION_NOT_FOUND" };

  const entry = (await findTicketScratches(userId, [session], now)).get(session.id);
  if (!entry) return { ok: false, reason: "NOT_ELIGIBLE" };

  const recorded = entry.scratch.attempts.find((row) => row.attempt === attempt);
  if (!recorded) {
    if (attempt > entry.event.maxRetries + 1) return { ok: false, reason: "RETRY_LIMIT" };
    if (entry.scratch.status === "NONE") return { ok: false, reason: "EVENT_ENDED" };
  }

  const drawn = await drawLuckyScratch(
    prisma,
    {
      eventId: entry.event.id,
      valetSessionId: session.id,
      attempt,
      actor: { audience: "CUSTOMER", userId },
    },
    { now, rand: options.rand },
  );
  if (!drawn.ok) return { ok: false, reason: DRAW_FAILURES[drawn.reason] };

  const { scratch } = drawn;
  return {
    ok: true,
    replay: drawn.replay,
    scratch: {
      scratchId: scratch.id,
      attempt: scratch.attempt,
      outcome: scratch.outcome,
      prizeId: scratch.prizeId,
      symbols: scratch.symbols,
      prize: entry.scratch.prizes.find((prize) => prize.id === scratch.prizeId) ?? null,
      canRetry: scratch.outcome === "RETRY" && now < entry.event.endsAt,
    },
  };
};

export { scratchTicket };
