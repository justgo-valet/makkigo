import { ACTIVE_VALET_SESSION_STATUSES } from "./valetSession";

import type { NotificationChannel, Prisma } from "../generated/prisma/client";

export const GUEST_PARKED_ALERT_TTL_MS = 12 * 60 * 60 * 1000;

export const guestSessionWhere = (
  merchantId: number,
  plateNumber: string,
): Prisma.ValetSessionWhereInput => ({
  plateNumber,
  status: { in: [...ACTIVE_VALET_SESSION_STATUSES] },
  OR: [
    { merchantId },
    { booth: { deletedAt: null, merchants: { some: { merchantId, status: "APPROVED" } } } },
  ],
});

export const createGuestParkedAlert = async (
  tx: Prisma.TransactionClient,
  input: { merchantId: number; plateNumber: string; phone: string; documentVersion: string },
  now: Date,
) => {
  const data = {
    ...input,
    agreedAt: now,
    expiresAt: new Date(now.getTime() + GUEST_PARKED_ALERT_TTL_MS),
  };
  const session = await tx.valetSession.findFirst({
    where: guestSessionWhere(input.merchantId, input.plateNumber),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, status: true },
  });

  if (session) {
    await tx.guestParkedAlert.updateMany({
      where: { valetSessionId: session.id, sendClaimedAt: null },
      data: { valetSessionId: null },
    });
    const sent = await tx.guestParkedAlert.findUnique({
      where: { valetSessionId: session.id },
      select: { id: true },
    });
    if (!sent) {
      const alert = await tx.guestParkedAlert.create({
        data: { ...data, valetSessionId: session.id },
        select: { id: true },
      });
      return {
        alertId: alert.id,
        linkedSessionId: session.id,
        sendNow: session.status === "PARKED",
      };
    }
  }

  const alert = await tx.guestParkedAlert.create({ data, select: { id: true } });
  return { alertId: alert.id, linkedSessionId: null, sendNow: false };
};

export const linkPendingGuestParkedAlert = async (
  tx: Prisma.TransactionClient,
  session: { id: number; boothId: number; plateNumber: string },
  now: Date,
) => {
  const alert = await tx.guestParkedAlert.findFirst({
    where: {
      plateNumber: session.plateNumber,
      valetSessionId: null,
      expiresAt: { gt: now },
      merchant: {
        deletedAt: null,
        booths: { some: { boothId: session.boothId, status: "APPROVED" } },
      },
    },
    orderBy: [{ agreedAt: "desc" }, { id: "desc" }],
    select: { id: true, merchantId: true },
  });
  if (!alert) return null;

  await tx.guestParkedAlert.update({
    where: { id: alert.id },
    data: { valetSessionId: session.id },
  });
  return { alertId: alert.id, merchantId: alert.merchantId };
};

export const claimGuestParkedAlertSend = async (
  db: Pick<Prisma.TransactionClient, "guestParkedAlert">,
  alertId: number,
  now: Date,
) => {
  const alert = await db.guestParkedAlert.findUnique({
    where: { id: alertId },
    select: {
      plateNumber: true,
      phone: true,
      merchantId: true,
      merchant: { select: { name: true } },
      valetSession: { select: { id: true, parkedAt: true } },
    },
  });
  if (!alert?.phone || !alert.valetSession?.parkedAt) return null;

  const { count } = await db.guestParkedAlert.updateMany({
    where: {
      id: alertId,
      sendClaimedAt: null,
      phone: { not: null },
      documentVersion: { not: "" },
      merchant: { deletedAt: null },
      valetSession: {
        status: "PARKED",
        plateNumber: alert.plateNumber,
        booth: { merchants: { some: { merchantId: alert.merchantId, status: "APPROVED" } } },
      },
    },
    data: { sendClaimedAt: now },
  });
  if (count === 0) return null;

  return {
    alertId,
    valetSessionId: alert.valetSession.id,
    phone: alert.phone,
    plateNumber: alert.plateNumber,
    merchantId: alert.merchantId,
    merchantName: alert.merchant.name,
    parkedAt: alert.valetSession.parkedAt,
  };
};

export const recordGuestParkedAlertResult = async (
  db: Pick<Prisma.TransactionClient, "guestParkedAlert">,
  alertId: number,
  result: { channel: NotificationChannel | null; sendResult: string },
) => {
  await db.guestParkedAlert.update({ where: { id: alertId }, data: result });
};
