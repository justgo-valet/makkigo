import "server-only";
import {
  ACTIVE_VALET_SESSION_STATUSES,
  activeAgentWhere,
  calculateValetFee,
  findFeePolicy,
  findStaffBankAccount,
  prisma,
} from "database";

import type { CurrentSession } from "@/libs/valet/contracts/currentSession";
import type { Prisma } from "database";

const ARRIVAL_SESSION_GAP_MS = 1000;

const toIso = (date: Date | null) => date?.toISOString() ?? null;

const isPickupStatus = (status: CurrentSession["status"]) =>
  status === "PICKUP_REQUESTED" || status === "PICKUP_PREPARING";

const getArrivalNotifiedAt = (session: {
  status: CurrentSession["status"];
  createdAt: Date;
  parkedAt: Date | null;
}) => {
  if (session.status === "ARRIVING" || !session.parkedAt) return session.createdAt;

  return session.parkedAt.getTime() - session.createdAt.getTime() > ARRIVAL_SESSION_GAP_MS
    ? session.createdAt
    : null;
};

const findSessionView = async (
  where: Prisma.ValetSessionWhereInput,
  now: Date,
): Promise<CurrentSession | null> => {
  const session = await prisma.valetSession.findFirst({
    where: { ...where, status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      status: true,
      ticketNumber: true,
      plateNumber: true,
      merchantId: true,
      boothId: true,
      parkedById: true,
      expectedArrivalAt: true,
      arrivalDelayMinutes: true,
      parkedAt: true,
      pickupRequestedAt: true,
      baseFee: true,
      actualFee: true,
      expectedPickupAt: true,
      createdAt: true,
      merchant: { select: { name: true } },
    },
  });

  if (!session) return null;

  const status = session.status as CurrentSession["status"];
  const { boothId, parkedAt, parkedById } = session;
  const feeBaseTime = status === "PARKED" ? now : session.pickupRequestedAt;
  const needsFee = parkedById !== null && parkedAt !== null && feeBaseTime !== null;

  const [feePolicy, waitingPickupCount, staffBankAccount, parkerActiveCount] = await Promise.all([
    needsFee ? findFeePolicy(prisma, parkedById, feeBaseTime) : null,
    boothId === null
      ? null
      : prisma.valetSession.count({ where: { boothId, status: "PICKUP_REQUESTED" } }),
    parkedById !== null && isPickupStatus(status)
      ? findStaffBankAccount(prisma, parkedById, now)
      : null,
    parkedById !== null && boothId !== null && isPickupStatus(status)
      ? prisma.boothAgent.count({ where: { ...activeAgentWhere, staffId: parkedById, boothId } })
      : null,
  ]);
  const isParkerActive = parkerActiveCount !== null && parkerActiveCount > 0;

  const calculatedFee =
    feePolicy && parkedAt && feeBaseTime
      ? calculateValetFee(feePolicy, parkedAt, feeBaseTime)
      : null;
  const fee =
    calculatedFee && isPickupStatus(status) && session.baseFee !== null
      ? { ...calculatedFee, total: session.baseFee }
      : calculatedFee;

  return {
    id: session.id,
    status,
    ticketNumber: session.ticketNumber,
    plateNumber: session.plateNumber,
    merchantId: session.merchantId,
    merchantName: session.merchant?.name ?? null,
    arrivalNotifiedAt: toIso(getArrivalNotifiedAt({ ...session, status })),
    expectedArrivalAt: toIso(session.expectedArrivalAt),
    arrivalDelayMinutes: session.arrivalDelayMinutes,
    parkedAt: toIso(parkedAt),
    pickupRequestedAt: toIso(session.pickupRequestedAt),
    waitingPickupCount,
    fee,
    actualFee: session.actualFee,
    expectedPickupAt: toIso(session.expectedPickupAt),
    bankAccount: isParkerActive ? staffBankAccount : null,
    bankAccountUnavailable: parkerActiveCount !== null && !isParkerActive,
  };
};

const getCurrentSession = (userId: number, now: Date = new Date()) =>
  findSessionView({ userId }, now);

const getMyActiveSession = (userId: number, valetSessionId: number, now: Date = new Date()) =>
  findSessionView({ id: valetSessionId, userId }, now);

export { findSessionView, getCurrentSession, getMyActiveSession };
