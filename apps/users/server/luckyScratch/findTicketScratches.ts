import "server-only";
import { luckyKstDayRange, prisma } from "database";

import { toLuckyPrizeSummary } from "@/server/luckyScratch/luckyPrize";
import {
  isFirstSessionOfDay,
  isScratchCandidate,
  matchLuckyEvent,
  summarizeTicketScratch,
} from "@/server/luckyScratch/ticketScratchRules";

import type { TicketScratch } from "@/libs/luckyScratch/contracts/luckyScratch";
import type { ScratchSessionInput } from "@/server/luckyScratch/ticketScratchRules";

const EVENT_SELECT = {
  id: true,
  startsAt: true,
  endsAt: true,
  merchantScope: true,
  maxRetries: true,
  merchants: { select: { merchantId: true } },
  prizes: {
    select: { id: true, name: true, imageKey: true, valueWon: true, totalQuantity: true },
    orderBy: [{ displayOrder: "asc" as const }, { id: "asc" as const }],
  },
};

type TicketScratchEntry = {
  scratch: TicketScratch;
  event: { id: number; endsAt: Date; maxRetries: number };
};

// 회원의 세션들에 대해 긁는 칸 상태를 한 번에 계산한다. 자격이 없는 세션은 결과에 없다(= NONE).
// 자격은 있지만 이벤트가 끝나 칸이 사라진 세션은 scratch.status 가 NONE 이다.
const findTicketScratches = async (
  userId: number,
  sessions: ScratchSessionInput[],
  now = new Date(),
): Promise<Map<number, TicketScratchEntry>> => {
  const result = new Map<number, TicketScratchEntry>();
  const candidates = sessions.filter(isScratchCandidate);
  if (candidates.length === 0) return result;

  const parkedTimes = candidates.map((session) => session.parkedAt.getTime());
  const earliest = new Date(Math.min(...parkedTimes));
  const latest = new Date(Math.max(...parkedTimes));
  const events = (
    await prisma.luckyEvent.findMany({
      where: {
        audience: "CUSTOMER",
        deletedAt: null,
        startsAt: { lte: latest },
        endsAt: { gt: earliest },
      },
      select: EVENT_SELECT,
    })
  ).map((event) => ({
    ...event,
    merchantIds: event.merchants.map(({ merchantId }) => merchantId),
  }));
  if (events.length === 0) return result;

  const matched = candidates.flatMap((session) => {
    const event = matchLuckyEvent(events, session.merchantId, session.parkedAt);
    return event ? [{ session, event }] : [];
  });
  if (matched.length === 0) return result;

  const sameUserSessions = await prisma.valetSession.findMany({
    where: {
      userId,
      merchantId: { in: [...new Set(matched.map(({ session }) => session.merchantId))] },
      parkedAt: { gte: luckyKstDayRange(earliest).start, lt: luckyKstDayRange(latest).end },
      status: { not: "CANCELLED" },
    },
    select: { id: true, merchantId: true, parkedAt: true },
  });
  const eligible = matched.filter(({ session }) => isFirstSessionOfDay(session, sameUserSessions));
  if (eligible.length === 0) return result;

  const eventIds = [...new Set(eligible.map(({ event }) => event.id))];
  const liveEventIds = events.filter((event) => now < event.endsAt).map((event) => event.id);
  const [scratches, wonCounts] = await Promise.all([
    prisma.luckyScratch.findMany({
      where: {
        eventId: { in: eventIds },
        valetSessionId: { in: eligible.map(({ session }) => session.id) },
      },
      select: {
        id: true,
        eventId: true,
        valetSessionId: true,
        attempt: true,
        outcome: true,
        prizeId: true,
        symbols: true,
        phoneConfirmedAt: true,
      },
      orderBy: { attempt: "asc" },
    }),
    liveEventIds.length === 0
      ? Promise.resolve([])
      : prisma.luckyScratch.groupBy({
          by: ["prizeId"],
          where: {
            eventId: { in: liveEventIds },
            outcome: "WIN",
            deliveryStatus: { not: "CANCELLED" },
          },
          _count: { _all: true },
        }),
  ]);
  const wonOf = (prizeId: number) =>
    wonCounts.find((row) => row.prizeId === prizeId)?._count._all ?? 0;

  for (const { session, event } of eligible) {
    const prizes = event.prizes.map(toLuckyPrizeSummary);
    const soldOut =
      event.prizes.length > 0 &&
      event.prizes.every((prize) => wonOf(prize.id) >= prize.totalQuantity);
    const attempts = scratches
      .filter((row) => row.eventId === event.id && row.valetSessionId === session.id)
      .map((row) => ({
        scratchId: row.id,
        attempt: row.attempt,
        outcome: row.outcome,
        prizeId: row.prizeId,
        symbols: row.symbols,
        prize: prizes.find((prize) => prize.id === row.prizeId) ?? null,
        phoneConfirmed: row.phoneConfirmedAt !== null,
      }));
    const scratch = summarizeTicketScratch({ event, prizes, attempts, soldOut, now });
    result.set(session.id, {
      scratch,
      event: { id: event.id, endsAt: event.endsAt, maxRetries: event.maxRetries },
    });
  }
  return result;
};

export { findTicketScratches };
export type { TicketScratchEntry };
