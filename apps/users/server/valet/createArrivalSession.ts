import "server-only";
import {
  ACTIVE_VALET_SESSION_STATUSES,
  activeAgentWhere,
  lockMerchantBooths,
  lockPlateNumber,
  prisma,
  usableMerchantWhere,
} from "database";

import { hasAgreedToConsent } from "@/server/consent/hasRequiredConsents";
import { estimateArrivalAt } from "@/server/location/estimateArrivalAt";

import type { ArrivalEstimate } from "@/server/location/estimateArrivalAt";

import type { ArrivalErrorCode, SendArrivalRequest } from "@/libs/valet/contracts/arrival";
import type { Prisma } from "database";

type CreateArrivalSessionResult =
  | { ok: true; valetSessionId: number; notificationIds: number[] }
  | { ok: false; reason: ArrivalErrorCode };

const isUsableMerchant = async (client: Prisma.TransactionClient, merchantId: number) =>
  (await client.merchant.count({ where: { id: merchantId, ...usableMerchantWhere } })) > 0;

const findArrivalRecipientIds = async (tx: Prisma.TransactionClient, merchantId: number) => {
  const agents = await tx.boothAgent.findMany({
    where: {
      ...activeAgentWhere,
      staff: { ...activeAgentWhere.staff, notificationsEnabled: true },
      booth: { merchantId },
    },
    select: { staffId: true },
    distinct: ["staffId"],
  });

  return agents.map((agent) => agent.staffId);
};

const createArrivalSession = async (
  userId: number,
  { merchantId, location }: SendArrivalRequest,
): Promise<CreateArrivalSessionResult> => {
  const [vehicle, merchant] = await Promise.all([
    prisma.vehicle.findUnique({ where: { userId }, select: { id: true, plateNumber: true } }),
    prisma.merchant.findFirst({
      where: { id: merchantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
      },
    }),
  ]);

  if (!vehicle) return { ok: false, reason: "VEHICLE_REQUIRED" };
  if (!merchant) return { ok: false, reason: "MERCHANT_NOT_FOUND" };
  if (!(await isUsableMerchant(prisma, merchantId))) {
    return { ok: false, reason: "NO_AVAILABLE_BOOTH" };
  }

  const locationAgreed = location
    ? await hasAgreedToConsent(userId, "LOCATION_BASED_SERVICE")
    : false;
  const usesLocation = location !== undefined && locationAgreed;
  const estimate: ArrivalEstimate = usesLocation
    ? await estimateArrivalAt(location, merchant)
    : {
        expectedArrivalAt: null,
        outcome: location === undefined ? "NO_LOCATION" : "NO_LOCATION_CONSENT",
        kakaoResultCode: null,
      };
  const { expectedArrivalAt } = estimate;

  return prisma.$transaction(async (tx) => {
    await lockPlateNumber(tx, vehicle.plateNumber);

    const user = await tx.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    });

    if (!user) throw new Error("Withdrawn user cannot send an arrival notification");

    await lockMerchantBooths(tx, [merchantId], "SHARE");
    const usable = await isUsableMerchant(tx, merchantId);

    const activeSession = await tx.valetSession.findFirst({
      where: {
        plateNumber: vehicle.plateNumber,
        status: { in: [...ACTIVE_VALET_SESSION_STATUSES] },
      },
      select: { id: true },
    });

    const session =
      activeSession || !usable
        ? null
        : await tx.valetSession.create({
            data: {
              status: "ARRIVING",
              plateNumber: vehicle.plateNumber,
              vehicleId: vehicle.id,
              userId,
              merchantId,
              expectedArrivalAt,
            },
            select: { id: true },
          });

    if (usesLocation) {
      await tx.locationUseLog.create({
        data: { userId, valetSessionId: session?.id ?? null, purpose: "ARRIVAL_ETA" },
      });
    }

    if (!usable) return { ok: false, reason: "NO_AVAILABLE_BOOTH" } as const;
    if (!session) return { ok: false, reason: "ACTIVE_SESSION_EXISTS" } as const;

    // 예상 시각이 '미정'인 원인을 운영 로그로 가려내기 위한 한 줄. 좌표 · 차량 번호는 남기지 않는다.
    console.info("Arrival ETA", {
      valetSessionId: session.id,
      merchantId,
      outcome: estimate.outcome,
      kakaoResultCode: estimate.kakaoResultCode,
    });

    const recipientIds = await findArrivalRecipientIds(tx, merchantId);
    const notifications = await tx.notification.createManyAndReturn({
      data: recipientIds.map((staffId) => ({
        type: "ARRIVAL" as const,
        staffId,
        valetSessionId: session.id,
        title: "도착 알림",
        body: `${merchant.name} · ${vehicle.plateNumber} 차량이 곧 도착해요`,
      })),
      select: { id: true },
    });

    return {
      ok: true,
      valetSessionId: session.id,
      notificationIds: notifications.map(({ id }) => id),
    } as const;
  });
};

export { createArrivalSession };
