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
  | {
      ok: false;
      reason: "MERCHANT_REQUIRED" | "MERCHANT_NOT_REGISTERED" | "ACTIVE_SESSION_EXISTS" | "PLATE_NUMBER_AMBIGUOUS";
    };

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
    const lastFour = plateNumber.slice(-4);
    const isLastFour = plateNumber === lastFour;
    await lockPlateNumber(tx, lastFour);

    const vehicles = await tx.vehicle.findMany({
      where: {
        plateNumber: isLastFour ? { endsWith: lastFour } : plateNumber,
        user: { deletedAt: null },
      },
      select: { id: true, userId: true, plateNumber: true },
      take: 2,
    });
    const vehicle = vehicles.length === 1 ? vehicles[0] : undefined;
    const fullPlate = isLastFour ? vehicle?.plateNumber : plateNumber;
    if (fullPlate) await lockPlateNumber(tx, fullPlate);
    await lockMerchantBooths(tx, [merchant.id], "SHARE");

    const activeMembership = await tx.boothAgent.findFirst({
      where: { staffId, ...activeAgentWhere, booth: { merchantId: merchant.id } },
      select: { id: true },
    });
    if (!activeMembership) return "MERCHANT_NOT_REGISTERED";

    const activeStatus = { in: [...ACTIVE_VALET_SESSION_STATUSES] };
    if (isLastFour) {
      const sameLastFour = await tx.valetSession.findFirst({
        where: { merchantId: merchant.id, plateNumber: { endsWith: lastFour }, status: activeStatus },
        select: { id: true },
      });
      if (sameLastFour) return "PLATE_NUMBER_AMBIGUOUS";
    }

    const activeSession =
      fullPlate &&
      (await tx.valetSession.findFirst({
        where: { plateNumber: fullPlate, status: activeStatus },
        select: { id: true },
      }));
    if (activeSession && !isLastFour) return "ACTIVE_SESSION_EXISTS";

    const linked = activeSession ? undefined : vehicle;
    const savedPlateNumber = linked?.plateNumber ?? plateNumber;
    const session = await tx.valetSession.create({
      data: {
        status: "PARKED",
        plateNumber: savedPlateNumber,
        vehicleId: linked?.id,
        userId: linked?.userId,
        merchantId: merchant.id,
        boothId,
        ticketVersionId,
        ticketNumber: await nextTicketNumber(tx, merchant.id, now),
        parkedAt: now,
        parkedById: staffId,
      },
      select: { id: true },
    });

    return { valetSessionId: session.id, userId: linked?.userId ?? null, plateNumber: savedPlateNumber };
  });

  if (typeof added === "string") return { ok: false, reason: added };

  return {
    ok: true,
    valetSessionId: added.valetSessionId,
    notice: added.userId
      ? {
          userId: added.userId,
          valetSessionId: added.valetSessionId,
          plateNumber: added.plateNumber,
          merchantName: merchant.name,
        }
      : null,
  };
};

export { addParkedVehicle };
