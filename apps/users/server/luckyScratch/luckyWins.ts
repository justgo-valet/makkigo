import "server-only";
import { prisma } from "database";

import { toLuckyPrizeSummary } from "@/server/luckyScratch/luckyPrize";

import type { LuckyWinsResponse } from "@/libs/luckyScratch/contracts/luckyScratch";

const LUCKY_WINS_LIMIT = 50;

// 내 당첨 내역(고객 이벤트). 최근 당첨 먼저
const getLuckyWins = async (userId: number): Promise<LuckyWinsResponse> => {
  const rows = await prisma.luckyScratch.findMany({
    where: { userId, outcome: "WIN", prizeId: { not: null }, event: { audience: "CUSTOMER" } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: LUCKY_WINS_LIMIT,
    select: {
      id: true,
      valetSessionId: true,
      createdAt: true,
      phoneConfirmedAt: true,
      deliveryStatus: true,
      prize: { select: { id: true, name: true, imageKey: true, valueWon: true } },
    },
  });
  return {
    wins: rows.flatMap((row) =>
      row.prize
        ? [
            {
              scratchId: row.id,
              valetSessionId: row.valetSessionId,
              prize: toLuckyPrizeSummary(row.prize),
              createdAt: row.createdAt.toISOString(),
              phoneConfirmed: row.phoneConfirmedAt !== null,
              deliveryStatus: row.deliveryStatus ?? "PENDING",
            },
          ]
        : [],
    ),
  };
};

// 당첨 안내에서 "내 번호가 맞아요" 를 누른 시각을 남긴다. 내 당첨이 아니면 false
const confirmLuckyWinPhone = async (userId: number, scratchId: number, now = new Date()) => {
  const { count } = await prisma.luckyScratch.updateMany({
    where: { id: scratchId, userId, outcome: "WIN" },
    data: { phoneConfirmedAt: now },
  });
  return count > 0;
};

export { confirmLuckyWinPhone, getLuckyWins };
