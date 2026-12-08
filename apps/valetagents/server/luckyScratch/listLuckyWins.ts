import "server-only";

import { prisma } from "database";

import { prizeSummarySelect, toPrizeSummary } from "./agentLuckyData";

import type { LuckyWinsResponse } from "@/libs/luckyScratch/contracts";

const LUCKY_WIN_LIMIT = 50;

// 내 당첨 내역(최신순) + 당첨 연락을 받을 번호. 기사가 없으면 null
const listLuckyWins = async (staffId: number, imageBaseUrl: string): Promise<LuckyWinsResponse | null> => {
  const [staff, wins] = await Promise.all([
    prisma.staff.findFirst({ where: { id: staffId, deletedAt: null }, select: { phone: true } }),
    prisma.luckyScratch.findMany({
      where: { staffId, outcome: "WIN", event: { audience: "AGENT" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LUCKY_WIN_LIMIT,
      select: {
        id: true,
        createdAt: true,
        deliveryStatus: true,
        event: { select: { title: true } },
        prize: { select: prizeSummarySelect },
        valetSession: {
          select: {
            id: true,
            status: true,
            plateNumber: true,
            ticketNumber: true,
            merchant: { select: { name: true } },
          },
        },
      },
    }),
  ]);
  if (!staff) return null;

  return {
    phone: staff.phone?.trim() || null,
    items: wins.map((win) => ({
      scratchId: win.id,
      eventTitle: win.event.title,
      prize: win.prize ? toPrizeSummary(imageBaseUrl, win.prize) : null,
      createdAt: win.createdAt.toISOString(),
      deliveryStatus: win.deliveryStatus ?? "PENDING",
      session: {
        id: win.valetSession.id,
        status: win.valetSession.status,
        plateNumber: win.valetSession.plateNumber,
        merchantName: win.valetSession.merchant?.name ?? null,
        ticketNumber: win.valetSession.ticketNumber,
      },
    })),
  };
};

export { listLuckyWins };
