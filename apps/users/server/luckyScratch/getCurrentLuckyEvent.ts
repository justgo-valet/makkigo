import "server-only";
import { prisma } from "database";

import { findTicketScratches } from "@/server/luckyScratch/findTicketScratches";
import { toLuckyPrizeSummary } from "@/server/luckyScratch/luckyPrize";

import type { CurrentLuckyEventResponse } from "@/libs/luckyScratch/contracts/luckyScratch";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

const formatKstDate = (date: Date) => {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${kst.getUTCFullYear()}.${pad(kst.getUTCMonth() + 1)}.${pad(kst.getUTCDate())}`;
};

// 끝 시각은 그 시각 전까지라서, 0시에 끝나면 전날까지로 보여 준다
const formatLuckyPeriod = (startsAt: Date, endsAt: Date) =>
  `${formatKstDate(startsAt)} ~ ${formatKstDate(new Date(endsAt.getTime() - 1))}`;

const describeMerchants = (scope: "ALL" | "SELECTED", names: string[]) => {
  if (scope === "ALL" || names.length === 0) return "마끼고 발렛 모든 스토어";
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} 등 ${names.length}곳`;
};

// 어드민이 쓴 유의사항의 {기간} · {대상 업체} · {하루 장수} 를 이벤트 값으로 바꾼다
const fillLuckyRules = (
  rulesText: string,
  values: { period: string; merchants: string; dailyLimit: number | null },
) =>
  rulesText
    .replaceAll("{기간}", values.period)
    .replaceAll("{대상 스토어}", values.merchants)
    .replaceAll(
      "{하루 장수}",
      values.dailyLimit === null ? "제한 없이" : String(values.dailyLimit),
    );

// 진행 중인 고객 이벤트와 지금 긁을 수 있는 내 티켓
const getCurrentLuckyEvent = async (
  userId: number,
  now = new Date(),
): Promise<CurrentLuckyEventResponse> => {
  const event = await prisma.luckyEvent.findFirst({
    where: { audience: "CUSTOMER", deletedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      merchantScope: true,
      retryProbabilityPpm: true,
      maxRetries: true,
      dailyLimitPerPerson: true,
      rulesText: true,
      merchants: { select: { merchant: { select: { name: true } } } },
      prizes: {
        select: {
          id: true,
          name: true,
          imageKey: true,
          valueWon: true,
          totalQuantity: true,
          probabilityPpm: true,
        },
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!event) return { event: null, readySessionIds: [] };

  const [wonCounts, sessions] = await Promise.all([
    prisma.luckyScratch.groupBy({
      by: ["prizeId"],
      where: { eventId: event.id, outcome: "WIN", deliveryStatus: { not: "CANCELLED" } },
      _count: { _all: true },
    }),
    prisma.valetSession.findMany({
      where: {
        userId,
        merchantId: { not: null },
        ticketVersionId: { not: null },
        parkedAt: { gte: event.startsAt, lte: now },
        status: { not: "CANCELLED" },
      },
      select: { id: true, merchantId: true, parkedAt: true, status: true, ticketVersionId: true },
    }),
  ]);
  const scratches = await findTicketScratches(userId, sessions, now);
  const merchantNames = event.merchants.map(({ merchant }) => merchant.name);

  return {
    event: {
      id: event.id,
      title: event.title,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt.toISOString(),
      merchantScope: event.merchantScope,
      merchantNames,
      prizes: event.prizes.map((prize) => {
        const won = wonCounts.find((row) => row.prizeId === prize.id)?._count._all ?? 0;
        return {
          ...toLuckyPrizeSummary(prize),
          totalQuantity: prize.totalQuantity,
          remainingQuantity: Math.max(0, prize.totalQuantity - won),
          probabilityPpm: prize.probabilityPpm,
        };
      }),
      retryProbabilityPpm: event.retryProbabilityPpm,
      maxRetries: event.maxRetries,
      rulesText: fillLuckyRules(event.rulesText, {
        period: formatLuckyPeriod(event.startsAt, event.endsAt),
        merchants: describeMerchants(event.merchantScope, merchantNames),
        dailyLimit: event.dailyLimitPerPerson,
      }),
    },
    readySessionIds: [...scratches]
      .filter(([, entry]) => entry.scratch.canScratch)
      .map(([sessionId]) => sessionId)
      .sort((left, right) => right - left),
  };
};

export { fillLuckyRules, formatLuckyPeriod, getCurrentLuckyEvent };
