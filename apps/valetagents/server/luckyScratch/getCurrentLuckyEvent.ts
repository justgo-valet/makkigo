import "server-only";

import { prisma } from "database";

import { countPrizeWins, countTodayUsed, toPrizeSummary } from "./agentLuckyData";
import { renderLuckyRules } from "./agentScratchRules";

import type { CurrentLuckyEventResponse } from "@/libs/luckyScratch/contracts";

// 지금 진행 중인 기사 이벤트(경품 안내 · 유의사항 · 오늘 긁은 장수)
const getCurrentLuckyEvent = async (
  staffId: number,
  imageBaseUrl: string,
  now = new Date(),
): Promise<CurrentLuckyEventResponse> => {
  const event = await prisma.luckyEvent.findFirst({
    where: { audience: "AGENT", deletedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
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
      merchants: { select: { merchant: { select: { name: true } } }, orderBy: { merchantId: "asc" } },
      prizes: {
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        select: { id: true, name: true, imageKey: true, valueWon: true, totalQuantity: true, probabilityPpm: true },
      },
    },
  });
  if (!event) return { event: null };

  const [wins, todayUsed] = await Promise.all([countPrizeWins([event.id]), countTodayUsed(staffId, [event.id], now)]);
  const merchantNames = event.merchantScope === "ALL" ? null : event.merchants.map(({ merchant }) => merchant.name);

  return {
    event: {
      id: event.id,
      title: event.title,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt.toISOString(),
      rules: renderLuckyRules({
        rulesText: event.rulesText,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        merchantNames,
        dailyLimit: event.dailyLimitPerPerson,
      }),
      merchantNames,
      prizes: event.prizes.map((prize) => ({
        ...toPrizeSummary(imageBaseUrl, prize),
        totalQuantity: prize.totalQuantity,
        remainingQuantity: Math.max(0, prize.totalQuantity - (wins.get(prize.id) ?? 0)),
        probabilityPpm: prize.probabilityPpm,
      })),
      retryProbabilityPpm: event.retryProbabilityPpm,
      maxRetries: event.maxRetries,
      dailyLimit: event.dailyLimitPerPerson,
      todayUsed: todayUsed.get(event.id) ?? 0,
    },
  };
};

export { getCurrentLuckyEvent };
