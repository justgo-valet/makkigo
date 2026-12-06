import { randomInt } from "node:crypto";

import { Prisma } from "../generated/prisma/client";

import type { LuckyAudience, LuckyScratchOutcome, PrismaClient } from "../generated/prisma/client";

// 행운 스크래치 결과 정하기 — 고객 앱 · 파트너 앱이 함께 쓴다 → docs/planning/lucky-scratch.md
// 앱은 "이 사람이 이 티켓을 긁을 수 있는지(자격)" 만 판단하고, 결과 · 수량 · 하루 장수 · 멱등은 여기서 지킨다.

export const LUCKY_PPM_TOTAL = 1_000_000;
export const LUCKY_RETRY_SYMBOL = "retry";
// 꽝 칸에 섞는 그림(상품 그림 · "한 번 더" 와 함께)
export const LUCKY_FILLER_SYMBOLS = ["car", "ticket", "wheel", "parking"] as const;
// 꽝 가운데 "거의 당첨"(같은 그림 2개)의 최대 비율
const NEAR_MISS_RATE = 0.2;

type Rand = (max: number) => number;
const defaultRand: Rand = (max) => randomInt(0, max);

export type LuckyActor = { audience: "CUSTOMER"; userId: number } | { audience: "AGENT"; staffId: number };

// 한국 시간 하루 [시작, 끝)
export const luckyKstDayRange = (at: Date) => {
  const kst = new Date(at.getTime() + 9 * 60 * 60 * 1000);
  const start = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - 9 * 60 * 60 * 1000);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
};

// 난수 하나로 결과를 고른다: 상품 확률을 순서대로 쌓은 구간 → 한 번 더 구간 → 나머지 꽝
export const pickLuckyOutcome = (
  roll: number,
  prizes: { id: number; probabilityPpm: number }[],
  retryProbabilityPpm: number,
): { outcome: LuckyScratchOutcome; prizeId: number | null } => {
  let edge = 0;
  for (const prize of prizes) {
    edge += prize.probabilityPpm;
    if (roll < edge) return { outcome: "WIN", prizeId: prize.id };
  }
  edge += retryProbabilityPpm;
  if (roll < edge) return { outcome: "RETRY", prizeId: null };
  return { outcome: "LOSE", prizeId: null };
};

// 보여 줄 그림 3개. 상품 그림은 `prize:{id}`.
export const buildLuckySymbols = (
  result: { outcome: LuckyScratchOutcome; prizeId: number | null },
  prizeIds: number[],
  rand: Rand = defaultRand,
): string[] => {
  if (result.outcome === "WIN") return Array(3).fill(`prize:${result.prizeId}`);
  if (result.outcome === "RETRY") return Array(3).fill(LUCKY_RETRY_SYMBOL);
  const pool = [...prizeIds.map((id) => `prize:${id}`), LUCKY_RETRY_SYMBOL, ...LUCKY_FILLER_SYMBOLS];
  const pick = () => pool[rand(pool.length)]!;
  if (rand(1000) < NEAR_MISS_RATE * 1000) {
    const twin = pick();
    const others = pool.filter((symbol) => symbol !== twin);
    const odd = others[rand(others.length)]!;
    const symbols = [twin, twin, odd];
    const oddAt = rand(3);
    [symbols[2], symbols[oddAt]] = [symbols[oddAt]!, symbols[2]!];
    return symbols;
  }
  // 세 그림이 모두 다르게
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = rand(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled.slice(0, 3);
};

// 그 시각 · 그 업체에 진행 중인 대상별 이벤트(주차 시각 기준). 없으면 null
export const findLuckyEventAt = (
  db: PrismaClient | Prisma.TransactionClient,
  audience: LuckyAudience,
  merchantId: number,
  at: Date,
) =>
  db.luckyEvent.findFirst({
    where: {
      audience,
      deletedAt: null,
      startsAt: { lte: at },
      endsAt: { gt: at },
      OR: [{ merchantScope: "ALL" }, { merchants: { some: { merchantId } } }],
    },
    orderBy: { startsAt: "desc" },
  });

const scratchSelect = {
  id: true,
  eventId: true,
  valetSessionId: true,
  attempt: true,
  outcome: true,
  prizeId: true,
  symbols: true,
  createdAt: true,
  phoneConfirmedAt: true,
  deliveryStatus: true,
} as const;

export type LuckyScratchRecord = Prisma.LuckyScratchGetPayload<{ select: typeof scratchSelect }>;

export type DrawLuckyScratchResult =
  | { ok: true; scratch: LuckyScratchRecord; replay: boolean }
  | { ok: false; reason: "EVENT_NOT_FOUND" | "EVENT_ENDED" | "ATTEMPT_NOT_OPEN" | "DAILY_LIMIT" | "SOLD_OUT" };

// 한 시도의 결과를 정하고 기록한다. 같은 (이벤트, 티켓, 시도)를 다시 보내면 기록된 결과를 그대로 돌려준다.
// attempt 1 은 앱이 자격을 확인한 뒤에만 부른다. 2 이상은 바로 앞 시도가 RETRY 이고 max_retries 안일 때만 열린다.
export const drawLuckyScratch = async (
  prisma: PrismaClient,
  input: { eventId: number; valetSessionId: number; attempt: number; actor: LuckyActor },
  options: { now?: Date; rand?: Rand } = {},
): Promise<DrawLuckyScratchResult> => {
  const now = options.now ?? new Date();
  const rand = options.rand ?? defaultRand;
  const { eventId, valetSessionId, attempt, actor } = input;
  const key = { eventId_valetSessionId_attempt: { eventId, valetSessionId, attempt } };

  const existing = await prisma.luckyScratch.findUnique({ where: key, select: scratchSelect });
  if (existing) return { ok: true, scratch: existing, replay: true };

  try {
    return await prisma.$transaction(async (tx) => {
      const event = await tx.luckyEvent.findFirst({ where: { id: eventId, audience: actor.audience, deletedAt: null } });
      if (!event) return { ok: false, reason: "EVENT_NOT_FOUND" } as const;
      if (now >= event.endsAt) return { ok: false, reason: "EVENT_ENDED" } as const;

      // 같은 티켓의 시도는 하나씩(한 번 더 · 동시 요청)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lucky_scratch:${eventId}:${valetSessionId}`}))`;
      const again = await tx.luckyScratch.findUnique({ where: key, select: scratchSelect });
      if (again) return { ok: true, scratch: again, replay: true } as const;

      if (attempt > 1) {
        const previous = await tx.luckyScratch.findUnique({
          where: { eventId_valetSessionId_attempt: { eventId, valetSessionId, attempt: attempt - 1 } },
          select: { outcome: true },
        });
        if (previous?.outcome !== "RETRY" || attempt - 1 > event.maxRetries) {
          return { ok: false, reason: "ATTEMPT_NOT_OPEN" } as const;
        }
      } else if (attempt !== 1) {
        return { ok: false, reason: "ATTEMPT_NOT_OPEN" } as const;
      }

      const today = luckyKstDayRange(now);
      const actorWhere = actor.audience === "CUSTOMER" ? { userId: actor.userId } : { staffId: actor.staffId };
      if (attempt === 1 && event.dailyLimitPerPerson !== null) {
        const actorKey = actor.audience === "CUSTOMER" ? `u${actor.userId}` : `s${actor.staffId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`lucky_daily:${eventId}:${actorKey}`}))`;
        const used = await tx.luckyScratch.count({
          where: { eventId, attempt: 1, ...actorWhere, createdAt: { gte: today.start, lt: today.end } },
        });
        if (used >= event.dailyLimitPerPerson) return { ok: false, reason: "DAILY_LIMIT" } as const;
      }

      // 수량을 넘지 않게 상품 행을 잠그고(항상 같은 순서) 지금까지 당첨 수를 센다
      const prizes = await tx.$queryRaw<
        { id: number; probability_ppm: number; total_quantity: number; daily_quantity: number | null }[]
      >`SELECT id, probability_ppm, total_quantity, daily_quantity FROM lucky_prizes
        WHERE event_id = ${eventId} ORDER BY display_order, id FOR UPDATE`;
      const wonFilter = { eventId, outcome: "WIN" as const, deliveryStatus: { not: "CANCELLED" as const } };
      const [totals, todays] = await Promise.all([
        tx.luckyScratch.groupBy({ by: ["prizeId"], where: wonFilter, _count: { _all: true } }),
        tx.luckyScratch.groupBy({
          by: ["prizeId"],
          where: { ...wonFilter, createdAt: { gte: today.start, lt: today.end } },
          _count: { _all: true },
        }),
      ]);
      const countOf = (rows: typeof totals, id: number) => rows.find((row) => row.prizeId === id)?._count._all ?? 0;
      const available = (prize: (typeof prizes)[number]) =>
        countOf(totals, prize.id) < prize.total_quantity &&
        (prize.daily_quantity === null || countOf(todays, prize.id) < prize.daily_quantity);
      if (prizes.length > 0 && !prizes.some((prize) => countOf(totals, prize.id) < prize.total_quantity)) {
        return { ok: false, reason: "SOLD_OUT" } as const;
      }

      let result = pickLuckyOutcome(
        rand(LUCKY_PPM_TOTAL),
        prizes.map((prize) => ({ id: prize.id, probabilityPpm: prize.probability_ppm })),
        event.retryProbabilityPpm,
      );
      // 고른 상품이 다 나갔으면 다른 상품으로 넘기지 않고 꽝(공개 확률과 같게)
      if (result.outcome === "WIN" && !available(prizes.find((prize) => prize.id === result.prizeId)!)) {
        result = { outcome: "LOSE", prizeId: null };
      }
      // 한 번 더는 max_retries 까지만
      if (result.outcome === "RETRY" && attempt > event.maxRetries) result = { outcome: "LOSE", prizeId: null };

      const scratch = await tx.luckyScratch.create({
        data: {
          eventId,
          valetSessionId,
          attempt,
          ...actorWhere,
          outcome: result.outcome,
          prizeId: result.prizeId,
          symbols: buildLuckySymbols(result, prizes.map((prize) => prize.id), rand),
          deliveryStatus: result.outcome === "WIN" ? "PENDING" : null,
          createdAt: now,
        },
        select: scratchSelect,
      });
      return { ok: true, scratch, replay: false } as const;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const saved = await prisma.luckyScratch.findUnique({ where: key, select: scratchSelect });
      if (saved) return { ok: true, scratch: saved, replay: true };
    }
    throw error;
  }
};
