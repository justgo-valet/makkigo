import "server-only";

import { prisma } from "database";

import { listMyMemberships } from "@/server/merchant/myMerchants";

import { seoulDayRange, toSeoulDate } from "./seoulDay";

import type { CompletedHistory } from "@/libs/valet/contracts/completed-history";

const listCompletedValetSessions = async (
  staffId: number,
  date: string,
  now = new Date(),
): Promise<CompletedHistory> => {
  const memberships = await listMyMemberships(staffId);
  const sessions =
    memberships.length === 0
      ? []
      : await prisma.valetSession.findMany({
          where: {
            status: "COMPLETED",
            completedAt: seoulDayRange(date),
            OR: memberships.map(({ boothId, createdAt }) => ({ boothId, createdAt: { gte: createdAt } })),
          },
          orderBy: [{ completedAt: "desc" }, { id: "desc" }],
          select: {
            id: true,
            plateNumber: true,
            ticketNumber: true,
            parkedAt: true,
            completedAt: true,
            baseFee: true,
            actualFee: true,
            merchant: { select: { id: true, name: true } },
          },
        });
  const firstRegisteredAt = memberships.reduce(
    (first, { createdAt }) => (createdAt < first ? createdAt : first),
    now,
  );

  return {
    date,
    today: toSeoulDate(now),
    firstYear: Number(toSeoulDate(firstRegisteredAt).slice(0, 4)),
    merchants: memberships.map(({ merchant }) => ({ id: merchant.id, name: merchant.name })),
    items: sessions.map((session) => ({
      id: session.id,
      plateNumber: session.plateNumber,
      ticketNumber: session.ticketNumber,
      merchant: session.merchant,
      parkedAt: session.parkedAt?.toISOString() ?? null,
      completedAt: session.completedAt?.toISOString() ?? "",
      fee: session.actualFee ?? session.baseFee,
    })),
  };
};

export { listCompletedValetSessions };
