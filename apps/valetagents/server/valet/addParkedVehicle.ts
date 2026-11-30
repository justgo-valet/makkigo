import "server-only";

import {
  ACTIVE_VALET_SESSION_STATUSES,
  activeAgentWhere,
  findLatestTicketVersionId,
  lockMerchantBooths,
  lockPlateNumber,
  nextTicketNumber,
  prisma,
} from "database";

import { listMyMemberships } from "@/server/merchant/myMerchants";

import type { ParkedNotice } from "./notifyParked";

type AddParkedVehicleResult =
  | { ok: true; valetSessionId: number; notice: ParkedNotice | null }
  | { ok: false; reason: "MERCHANT_REQUIRED" | "MERCHANT_NOT_REGISTERED" | "ACTIVE_SESSION_EXISTS" };

const addParkedVehicle = async (
  staffId: number,
  plateNumber: string,
  merchantId?: number,
  now = new Date(),
): Promise<AddParkedVehicleResult> => {
  const memberships = await listMyMemberships(staffId);
  if (merchantId === undefined && memberships.length > 1) return { ok: false, reason: "MERCHANT_REQUIRED" };
  const membership =
    merchantId === undefined
      ? memberships[0]
      : memberships.find(({ merchant }) => merchant.id === merchantId);
  if (!membership) return { ok: false, reason: "MERCHANT_NOT_REGISTERED" };

  const { boothId, merchant } = membership;
  const ticketVersionId = await findLatestTicketVersionId(prisma, merchant.id);

  const added = await prisma.$transaction(async (tx) => {
    await lockPlateNumber(tx, plateNumber);
    await lockMerchantBooths(tx, [merchant.id], "SHARE");

    const activeMembership = await tx.boothAgent.findFirst({
      where: { staffId, ...activeAgentWhere, booth: { merchantId: merchant.id } },
      select: { id: true },
    });
    if (!activeMembership) return "MERCHANT_NOT_REGISTERED";

    const activeSession = await tx.valetSession.findFirst({
      where: { plateNumber, status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } },
      select: { id: true },
    });
    if (activeSession) return "ACTIVE_SESSION_EXISTS";

    const vehicle = await tx.vehicle.findFirst({
      where: { plateNumber, user: { deletedAt: null } },
      select: { id: true, userId: true },
    });
    const session = await tx.valetSession.create({
      data: {
        status: "PARKED",
        plateNumber,
        vehicleId: vehicle?.id,
        userId: vehicle?.userId,
        merchantId: merchant.id,
        boothId,
        ticketVersionId,
        ticketNumber: await nextTicketNumber(tx, merchant.id, now),
        parkedAt: now,
        parkedById: staffId,
      },
      select: { id: true },
    });

    return { valetSessionId: session.id, userId: vehicle?.userId ?? null };
  });

  if (typeof added === "string") return { ok: false, reason: added };

  return {
    ok: true,
    valetSessionId: added.valetSessionId,
    notice: added.userId
      ? {
          userId: added.userId,
          valetSessionId: added.valetSessionId,
          plateNumber,
          merchantName: merchant.name,
        }
      : null,
  };
};

export { addParkedVehicle };
