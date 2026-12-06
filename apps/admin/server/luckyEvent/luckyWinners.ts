import "server-only";

import { prisma } from "database";

import { toImageUrl } from "@/server/common/imageUrl";

import { checkDeliveryUpdate } from "./luckyEventRules";

import type { LuckyDeliveryStatus } from "database";

// 행운 스크래치 당첨자 · 지급 처리 · 현황 (슈퍼 어드민) → docs/planning/lucky-scratch.md "슈퍼 어드민"
// 상품은 그 발렛이 출차 완료(COMPLETED)된 뒤에만 "보냄" 으로 바꿀 수 있다(가짜 주차 방지).

const WINNERS_PAGE_SIZE = 50;

// eventId 를 빼면 모든 이벤트(지운 이벤트 제외)의 당첨자
const listLuckyWinners = async (eventId: number | null, options: { status?: LuckyDeliveryStatus; page: number }) => {
  const where = {
    ...(eventId === null ? { event: { deletedAt: null } } : { eventId }),
    outcome: "WIN" as const,
    ...(options.status ? { deliveryStatus: options.status } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.luckyScratch.count({ where }),
    prisma.luckyScratch.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (options.page - 1) * WINNERS_PAGE_SIZE,
      take: WINNERS_PAGE_SIZE,
      select: {
        id: true,
        createdAt: true,
        phoneConfirmedAt: true,
        deliveryStatus: true,
        deliveryHandledAt: true,
        deliveryMemo: true,
        deliveryHandledByAdmin: { select: { name: true } },
        event: { select: { id: true, title: true, audience: true } },
        prize: { select: { id: true, name: true, valueWon: true, imageKey: true } },
        user: { select: { id: true, phone: true } },
        staff: { select: { id: true, name: true, phone: true } },
        valetSession: {
          select: {
            id: true,
            status: true,
            plateNumber: true,
            parkedAt: true,
            completedAt: true,
            merchant: { select: { id: true, name: true } },
            parkedBy: { select: { id: true, name: true } },
          },
        },
      },
    }),
  ]);
  return {
    total,
    pageCount: Math.max(1, Math.ceil(total / WINNERS_PAGE_SIZE)),
    winners: rows.map(({ prize, user, staff, ...row }) => ({
      ...row,
      prize: prize ? { ...prize, imageUrl: toImageUrl(prize.imageKey) } : null,
      // 고객 이벤트는 회원, 기사 이벤트는 기사
      person: user ? { kind: "CUSTOMER" as const, name: null, ...user } : staff ? { kind: "AGENT" as const, ...staff } : null,
    })),
  };
};

const readLuckyStats = async (eventId: number) => {
  const [byOutcome, people, tickets] = await Promise.all([
    prisma.luckyScratch.groupBy({ by: ["outcome"], where: { eventId }, _count: { _all: true } }),
    prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT COALESCE('u' || user_id::text, 's' || staff_id::text)) AS count
      FROM lucky_scratches WHERE event_id = ${eventId}`,
    prisma.luckyScratch.count({ where: { eventId, attempt: 1 } }),
  ]);
  const outcome = (key: "WIN" | "RETRY" | "LOSE") => byOutcome.find((row) => row.outcome === key)?._count._all ?? 0;
  return {
    people: Number(people[0].count),
    tickets,
    attempts: outcome("WIN") + outcome("RETRY") + outcome("LOSE"),
    wins: outcome("WIN"),
    retries: outcome("RETRY"),
    loses: outcome("LOSE"),
  };
};

const updateLuckyDelivery = async (
  eventId: number,
  scratchId: number,
  adminId: number,
  input: { status: LuckyDeliveryStatus; memo: string | null },
  now = new Date(),
) => {
  const scratch = await prisma.luckyScratch.findFirst({
    where: { id: scratchId, eventId, outcome: "WIN" },
    select: { valetSession: { select: { status: true } } },
  });
  if (!scratch) return { ok: false, reason: "NOT_FOUND" } as const;
  const error = checkDeliveryUpdate(input.status, scratch.valetSession.status);
  if (error) return { ok: false, reason: error } as const;
  await prisma.luckyScratch.update({
    where: { id: scratchId },
    data: {
      deliveryStatus: input.status,
      deliveryMemo: input.memo || null,
      deliveryHandledAt: now,
      deliveryHandledByAdminId: adminId,
    },
  });
  return { ok: true } as const;
};

export { listLuckyWinners, readLuckyStats, updateLuckyDelivery, WINNERS_PAGE_SIZE };
