import "server-only";

import { prisma } from "database";

import { boothValetSessionListResponseSchema } from "@/libs/valet/contracts/sessions";
import { myBoothWhere, myMerchantWhere } from "@/server/merchant/myMerchants";

import { completedTodayWhere, readActiveValetSessions } from "./readValetSessionLists";

import type { BoothValetSessionListResponse } from "@/libs/valet/contracts/sessions";

const listValetSessions = async (
  staffId: number,
  imageBaseUrl: string,
  now = new Date(),
): Promise<BoothValetSessionListResponse | null> => {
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
    prisma.valetSession.count({ where: completedTodayWhere({ booth: myBoothWhere(staffId) }, now) }),
  ]);
  if (!staff) return null;

  return boothValetSessionListResponseSchema.parse({
    items,
    completedCount,
    notificationsEnabled: staff.notificationsEnabled,
  });
};

export { listValetSessions };
