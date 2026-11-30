import "server-only";
import { activeAgentWhere, prisma } from "database";

import { formatArrivalDelay } from "@/libs/valet/arrivalDelay";

import type { DelayArrivalErrorCode, DelayArrivalRequest } from "@/libs/valet/contracts/arrival";

type DelayArrivalSessionResult =
  | { ok: true; notificationIds: number[] }
  | { ok: false; reason: DelayArrivalErrorCode };

const delayArrivalSession = async (
  userId: number,
  valetSessionId: number,
  { minutes }: DelayArrivalRequest,
): Promise<DelayArrivalSessionResult> =>
  prisma.$transaction(async (tx) => {
    const session = await tx.valetSession.findFirst({
      where: { id: valetSessionId, userId },
      select: {
        plateNumber: true,
        merchantId: true,
        merchant: { select: { name: true } },
      },
    });

    if (!session) return { ok: false, reason: "SESSION_NOT_FOUND" } as const;

    const { count } = await tx.valetSession.updateMany({
      where: { id: valetSessionId, status: "ARRIVING" },
      data: { arrivalDelayMinutes: minutes, arrivalDelayedAt: new Date() },
    });

    if (count === 0) return { ok: false, reason: "NOT_DELAYABLE" } as const;
    if (session.merchantId === null) return { ok: true, notificationIds: [] } as const;

    const recipients = await tx.notification.findMany({
      where: {
        valetSessionId,
        type: "ARRIVAL",
        staff: {
          boothMemberships: {
            some: { ...activeAgentWhere, booth: { merchantId: session.merchantId } },
          },
        },
      },
      select: { staffId: true },
      distinct: ["staffId"],
    });
    const place = session.merchant ? `${session.merchant.name} · ` : "";

    const notifications = await tx.notification.createManyAndReturn({
      data: recipients.map(({ staffId }) => ({
        type: "ARRIVAL_DELAYED" as const,
        staffId,
        valetSessionId,
        title: "도착 지연",
        body: `${place}${session.plateNumber} 차량이 ${formatArrivalDelay(minutes)} 늦게 도착해요`,
      })),
      select: { id: true },
    });

    return { ok: true, notificationIds: notifications.map(({ id }) => id) } as const;
  });

export { delayArrivalSession };
