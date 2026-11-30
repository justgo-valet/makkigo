import "server-only";

import { prisma } from "database";

import { valetSessionListResponseSchema } from "@/libs/valet/contracts/sessions";
import { listMyMemberships, myBoothWhere, myMerchantWhere } from "@/server/merchant/myMerchants";

import { completedTodayWhere, readActiveValetSessions } from "./readValetSessionLists";

import type { ValetSessionListResponse } from "@/libs/valet/contracts/sessions";

const listValetSessions = async (
  staffId: number,
  imageBaseUrl: string,
  now = new Date(),
): Promise<ValetSessionListResponse | null> => {
  const [staff, items, completedCount] = await Promise.all([
    prisma.staff.findFirst({
      where: { id: staffId, deletedAt: null },
      select: { notificationsEnabled: true },
    }),
    readActiveValetSessions(
      {
        OR: [
          { status: "ARRIVING", merchant: myMerchantWhere(staffId) },
          {
            status: { in: ["PARKED", "PICKUP_REQUESTED", "PICKUP_PREPARING"] },
            booth: myBoothWhere(staffId),
          },
        ],
      },
      imageBaseUrl,
    ),
    listMyMemberships(staffId).then((memberships) =>
      memberships.length === 0
        ? 0
        : prisma.valetSession.count({
            where: completedTodayWhere(
              { OR: memberships.map(({ boothId, createdAt }) => ({ boothId, createdAt: { gte: createdAt } })) },
              now,
            ),
          }),
    ),
  ]);
  if (!staff) return null;

  return valetSessionListResponseSchema.parse({
    items,
    completedCount,
    notificationsEnabled: staff.notificationsEnabled,
  });
};

export { listValetSessions };
