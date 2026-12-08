import "server-only";

import { calculateValetFee, findFeePolicy, PARKED_VALET_SESSION_STATUSES, prisma } from "database";

import { myBoothWhere } from "@/server/merchant/myMerchants";

import type { PickupCompletedNotice } from "./notifyPickupCompleted";

type CompletePickupResult =
  | { ok: true; notice: PickupCompletedNotice | null }
  | { ok: false; reason: "SESSION_NOT_FOUND" | "NOT_COMPLETABLE" };

const feeUntil = async (parkedById: number | null, parkedAt: Date | null, now: Date) => {
  if (parkedById === null || parkedAt === null) return null;
  const feePolicy = await findFeePolicy(prisma, parkedById, now);
  return feePolicy ? calculateValetFee(feePolicy, parkedAt, now).total : null;
};

const completePickup = async (
  staffId: number,
  valetSessionId: number,
  now = new Date(),
): Promise<CompletePickupResult> => {
  const session = await prisma.valetSession.findFirst({
    where: { id: valetSessionId, booth: myBoothWhere(staffId) },
    select: {
      boothId: true,
      status: true,
      plateNumber: true,
      parkedAt: true,
      parkedById: true,
      user: { select: { id: true, deletedAt: true } },
      merchant: { select: { name: true } },
    },
  });

  const boothId = session?.boothId;
  if (!session || !boothId) return { ok: false, reason: "SESSION_NOT_FOUND" };
  if (!PARKED_VALET_SESSION_STATUSES.some((status) => status === session.status)) {
    return { ok: false, reason: "NOT_COMPLETABLE" };
  }

  const isEarly = session.status === "PARKED";
  const { count } = await prisma.valetSession.updateMany({
    where: { id: valetSessionId, boothId, status: session.status },
    data: {
      status: "COMPLETED",
      completedAt: now,
      completedById: staffId,
      ...(isEarly && { baseFee: await feeUntil(session.parkedById, session.parkedAt, now) }),
    },
  });

  if (count === 0) return { ok: false, reason: "NOT_COMPLETABLE" };

  return {
    ok: true,
    notice:
      session.user && !session.user.deletedAt
        ? {
            userId: session.user.id,
            valetSessionId,
            plateNumber: session.plateNumber,
            merchantName: session.merchant?.name ?? null,
          }
        : null,
  };
};

export { completePickup };
