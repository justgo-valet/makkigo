import "server-only";

import {
  activeAgentWhere,
  findLatestTicketVersionId,
  lockMerchantBooths,
  nextTicketNumber,
  prisma,
} from "database";

import { myMerchantWhere } from "@/server/merchant/myMerchants";

import type { ParkedNotice } from "./notifyParked";

type ParkValetSessionResult =
  | { ok: true; notice: ParkedNotice | null }
  | { ok: false; reason: "SESSION_NOT_FOUND" | "NOT_PARKABLE" };

const parkValetSession = async (
  staffId: number,
  valetSessionId: number,
  now = new Date(),
): Promise<ParkValetSessionResult> => {
  const session = await prisma.valetSession.findFirst({
    where: { id: valetSessionId, merchant: myMerchantWhere(staffId) },
    select: {
      status: true,
      plateNumber: true,
      user: { select: { id: true, deletedAt: true } },
      merchant: { select: { id: true, name: true, booth: { select: { id: true } } } },
    },
  });

  const boothId = session?.merchant?.booth?.id;
  if (!session?.merchant || !boothId) return { ok: false, reason: "SESSION_NOT_FOUND" };
  if (session.status !== "ARRIVING") return { ok: false, reason: "NOT_PARKABLE" };

  const merchantId = session.merchant.id;
  const ticketVersionId = await findLatestTicketVersionId(prisma, merchantId);
  const parked = await prisma.$transaction(async (tx) => {
    await lockMerchantBooths(tx, [merchantId], "SHARE");
    const membership = await tx.boothAgent.findFirst({
      where: { staffId, ...activeAgentWhere, booth: { merchantId } },
      select: { id: true },
    });
    if (!membership) return "SESSION_NOT_FOUND";

    const { count } = await tx.valetSession.updateMany({
      where: { id: valetSessionId, status: "ARRIVING" },
      data: { status: "PARKED", boothId, parkedAt: now, parkedById: staffId, ticketVersionId },
    });
    if (count === 0) return "NOT_PARKABLE";
    await tx.valetSession.update({
      where: { id: valetSessionId },
      data: { ticketNumber: await nextTicketNumber(tx, merchantId, now) },
    });
    return null;
  });

  if (parked) return { ok: false, reason: parked };

  // 업체에 발행된 티켓 디자인이 없으면 티켓 없이 주차 완료가 되고 고객 · 기사 화면에 티켓이 안 나온다.
  // 원인을 운영 로그로 가려내기 위한 한 줄. 차량 번호는 남기지 않는다.
  console.info("Valet parked", {
    valetSessionId,
    merchantId,
    hasTicketVersion: ticketVersionId !== null,
  });

  return {
    ok: true,
    notice:
      session.user && !session.user.deletedAt
        ? {
            userId: session.user.id,
            valetSessionId,
            plateNumber: session.plateNumber,
            merchantName: session.merchant.name,
          }
        : null,
  };
};

export { parkValetSession };
