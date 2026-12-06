import "server-only";

import { luckyKstDayRange, prisma } from "database";

import { toImageUrl } from "@/server/common/imageUrl";

import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts";

// 기사 이벤트 화면들이 함께 쓰는 조회

const requireImageBaseUrl = () => {
  const imageBaseUrl = process.env.IMAGE_BASE_URL;
  if (!imageBaseUrl) throw new Error("IMAGE_BASE_URL is required");
  return imageBaseUrl;
};

const prizeSummarySelect = { id: true, name: true, imageKey: true, valueWon: true } as const;

const toPrizeSummary = (
  imageBaseUrl: string,
  prize: { id: number; name: string; imageKey: string; valueWon: number },
): LuckyPrizeSummary => ({
  id: prize.id,
  name: prize.name,
  imageUrl: toImageUrl(imageBaseUrl, prize.imageKey),
  valueWon: prize.valueWon,
});

// 상품별 지금까지 당첨 수(취소된 당첨 제외 — drawLuckyScratch 와 같은 기준)
const countPrizeWins = async (eventIds: number[]) => {
  if (eventIds.length === 0) return new Map<number, number>();
  const rows = await prisma.luckyScratch.groupBy({
    by: ["prizeId"],
    where: { eventId: { in: eventIds }, outcome: "WIN", deliveryStatus: { not: "CANCELLED" } },
    _count: { _all: true },
  });
  return new Map(rows.flatMap((row) => (row.prizeId === null ? [] : [[row.prizeId, row._count._all] as const])));
};

// 이 기사가 오늘(한국 시간) 이벤트마다 새로 긁은 티켓 수(첫 시도 수 — drawLuckyScratch 의 하루 장수 기준)
const countTodayUsed = async (staffId: number, eventIds: number[], now: Date) => {
  if (eventIds.length === 0) return new Map<number, number>();
  const today = luckyKstDayRange(now);
  const rows = await prisma.luckyScratch.groupBy({
    by: ["eventId"],
    where: { eventId: { in: eventIds }, staffId, attempt: 1, createdAt: { gte: today.start, lt: today.end } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.eventId, row._count._all] as const));
};

const isSoldOut = (prizes: { id: number; totalQuantity: number }[], wins: Map<number, number>) =>
  prizes.length > 0 && prizes.every((prize) => (wins.get(prize.id) ?? 0) >= prize.totalQuantity);

export { countPrizeWins, countTodayUsed, isSoldOut, prizeSummarySelect, requireImageBaseUrl, toPrizeSummary };
