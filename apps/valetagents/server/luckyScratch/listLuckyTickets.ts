import "server-only";

import { createPlainTicketDesign, ticketDesignSchema } from "@makkigo/ticket-design";
import { prisma } from "database";

import { countPrizeWins, countTodayUsed, isSoldOut, prizeSummarySelect, toPrizeSummary } from "./agentLuckyData";
import { buildTicketScratch, isAgentEventFor } from "./agentScratchRules";

import type { LuckyTicket, LuckyTicketsResponse } from "@/libs/luckyScratch/contracts";

// 최근 14일 동안 내가 주차를 완료한 세션의 티켓(최신순 최대 100장)
const LUCKY_TICKET_DAYS = 14;
const LUCKY_TICKET_LIMIT = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const listLuckyTickets = async (
  staffId: number,
  imageBaseUrl: string,
  now = new Date(),
): Promise<LuckyTicketsResponse> => {
  const since = new Date(now.getTime() - LUCKY_TICKET_DAYS * DAY_MS);
  const sessions = await prisma.valetSession.findMany({
    where: {
      parkedById: staffId,
      parkedAt: { gte: since },
      merchantId: { not: null },
      status: { notIn: ["ARRIVING", "CANCELLED"] },
    },
    orderBy: [{ parkedAt: "desc" }, { id: "desc" }],
    take: LUCKY_TICKET_LIMIT,
    select: {
      id: true,
      status: true,
      plateNumber: true,
      ticketNumber: true,
      parkedAt: true,
      merchantId: true,
      merchant: { select: { name: true } },
      ticketVersion: { select: { design: true } },
    },
  });

  const oldest = sessions.at(-1)?.parkedAt ?? now;
  const events = await prisma.luckyEvent.findMany({
    where: { audience: "AGENT", deletedAt: null, startsAt: { lte: now }, endsAt: { gt: oldest } },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      merchantScope: true,
      maxRetries: true,
      dailyLimitPerPerson: true,
      merchants: { select: { merchantId: true } },
      prizes: {
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        select: { ...prizeSummarySelect, totalQuantity: true },
      },
    },
  });
  const windows = events.map((event) => ({
    ...event,
    merchantIds: event.merchants.map(({ merchantId }) => merchantId),
  }));
  const eventOf = (session: (typeof sessions)[number]) =>
    windows.find((event) => session.parkedAt && isAgentEventFor(event, session.merchantId, session.parkedAt)) ?? null;
  const matched = sessions.map((session) => ({ session, event: eventOf(session) }));
  // 칸이 없는 티켓 중, 그 업체가 대상인 진행 중 이벤트가 주차 뒤에 시작된 경우
  const liveEventAfter = (session: (typeof sessions)[number]) =>
    session.parkedAt !== null &&
    windows.some(
      (event) =>
        now < event.endsAt &&
        session.parkedAt! < event.startsAt &&
        session.merchantId !== null &&
        (event.merchantScope === "ALL" || event.merchantIds.includes(session.merchantId)),
    );
  const eventIds = [...new Set(matched.flatMap(({ event }) => (event ? [event.id] : [])))];

  const [scratches, wins, todayUsed] = await Promise.all([
    eventIds.length === 0
      ? []
      : prisma.luckyScratch.findMany({
          where: { eventId: { in: eventIds }, valetSessionId: { in: sessions.map(({ id }) => id) } },
          orderBy: { attempt: "asc" },
          select: { eventId: true, valetSessionId: true, attempt: true, outcome: true, prizeId: true, symbols: true },
        }),
    countPrizeWins(eventIds),
    countTodayUsed(staffId, eventIds, now),
  ]);

  const items = matched.flatMap(({ session, event }): LuckyTicket[] => {
    const design = session.ticketVersion
      ? ticketDesignSchema.safeParse(session.ticketVersion.design).data
      : session.merchant && createPlainTicketDesign(session.merchant.name, session.plateNumber);
    if (!design || !session.parkedAt) return [];
    return [
      {
        sessionId: session.id,
        status: session.status,
        plateNumber: session.plateNumber,
        merchantName: session.merchant?.name ?? null,
        ticketNumber: session.ticketNumber,
        parkedAt: session.parkedAt.toISOString(),
        design,
        scratch: event
          ? buildTicketScratch({
              event,
              results: scratches
                .filter((scratch) => scratch.eventId === event.id && scratch.valetSessionId === session.id)
                .map(({ attempt, outcome, prizeId, symbols }) => ({ attempt, outcome, prizeId, symbols })),
              now,
              todayUsed: todayUsed.get(event.id) ?? 0,
              soldOut: isSoldOut(event.prizes, wins),
            })
          : null,
        parkedBeforeEvent: !event && liveEventAfter(session),
      },
    ];
  });

  return {
    items,
    events: windows
      .filter((event) => eventIds.includes(event.id))
      .map((event) => ({
        id: event.id,
        title: event.title,
        endsAt: event.endsAt.toISOString(),
        prizes: event.prizes.map((prize) => toPrizeSummary(imageBaseUrl, prize)),
      })),
  };
};

export { LUCKY_TICKET_DAYS, listLuckyTickets };
