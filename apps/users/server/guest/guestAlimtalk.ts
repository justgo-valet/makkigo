import "server-only";
import { prisma } from "database";

import { sendAlimtalk } from "@/server/alimtalk/aligoClient";
import {
  GUEST_PARKED_TEMPLATE_NAME,
  buildGuestParkedButton,
  buildGuestParkedMessage,
} from "@/server/alimtalk/guestParkedTemplate";
import { findGuestSessionWhere } from "@/server/guest/guestSession";

import type { GuestAlimtalk, GuestAlimtalkRequest } from "@/libs/guest/contracts/guest";
import type { AlimtalkResult } from "@/server/alimtalk/aligoClient";

// 처음 보내기 1번 + 번호를 바꿔 다시 받기 1번
const MAX_GUEST_ALIMTALK_SENDS = 2;

type SendGuestAlimtalkFailure =
  | "SESSION_NOT_FOUND"
  | "NOT_PARKED"
  | "MEMBER_SESSION"
  | "LIMIT_REACHED"
  | "NOT_CONFIGURED"
  | "REJECTED"
  | "UNAVAILABLE";

type SendGuestAlimtalkResult =
  | { ok: true; alimtalk: GuestAlimtalk }
  | { ok: false; reason: SendGuestAlimtalkFailure };

const toGuestAlimtalk = (count: number, phoneTail: string | null): GuestAlimtalk => ({
  sentCount: count,
  phoneTail,
  canSend: count < MAX_GUEST_ALIMTALK_SENDS,
});

const sendGuestParkedAlimtalk = async (
  merchantId: number,
  { plateNumber, phoneNumber, documentVersion }: GuestAlimtalkRequest,
  send: (request: Parameters<typeof sendAlimtalk>[0]) => Promise<AlimtalkResult> = sendAlimtalk,
): Promise<SendGuestAlimtalkResult> => {
  const where = await findGuestSessionWhere(merchantId, plateNumber);
  if (!where) return { ok: false, reason: "SESSION_NOT_FOUND" };
  const session = await prisma.valetSession.findFirst({
    where: { ...where, merchant: { deletedAt: null } },
    select: {
      id: true,
      userId: true,
      status: true,
      parkedAt: true,
      guestAlimtalkCount: true,
      merchant: { select: { name: true } },
    },
  });
  if (!session || !session.merchant) return { ok: false, reason: "SESSION_NOT_FOUND" };
  if (session.userId !== null) return { ok: false, reason: "MEMBER_SESSION" };
  if (session.status === "ARRIVING" || !session.parkedAt)
    return { ok: false, reason: "NOT_PARKED" };

  // 같은 세션에 요청이 겹쳐도 한도를 넘지 않게 횟수를 먼저 조건부로 올려 자리를 잡는다
  const claimed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.valetSession.updateMany({
      where: { id: session.id, guestAlimtalkCount: { lt: MAX_GUEST_ALIMTALK_SENDS } },
      data: { guestAlimtalkCount: { increment: 1 } },
    });
    if (count === 0) return false;
    await tx.guestConsent.create({
      data: { valetSessionId: session.id, type: "ALIMTALK", documentVersion },
    });
    return true;
  });
  if (!claimed) return { ok: false, reason: "LIMIT_REACHED" };

  const variables = {
    place: session.merchant.name,
    plateNumber,
    parkedAt: session.parkedAt,
    merchantId,
  };
  const result = await send({
    receiver: phoneNumber,
    subject: GUEST_PARKED_TEMPLATE_NAME,
    message: buildGuestParkedMessage(variables),
    button: buildGuestParkedButton(variables),
  });

  if (!result.ok) {
    // 실패한 시도는 한도에서 빼 다시 시도할 수 있게 하고, 원인 코드만 남긴다(번호는 기록하지 않음)
    await prisma.valetSession.update({
      where: { id: session.id },
      data: { guestAlimtalkCount: { decrement: 1 }, guestAlimtalkResult: result.code },
    });
    console.error("Failed to send guest parked alimtalk", {
      valetSessionId: session.id,
      reason: result.reason,
      code: result.code,
    });
    return { ok: false, reason: result.reason };
  }

  const phoneTail = phoneNumber.slice(-4);
  const updated = await prisma.valetSession.update({
    where: { id: session.id },
    data: {
      guestAlimtalkSentAt: new Date(),
      guestAlimtalkPhoneTail: phoneTail,
      guestAlimtalkResult: "SENT",
    },
    select: { guestAlimtalkCount: true },
  });

  return { ok: true, alimtalk: toGuestAlimtalk(updated.guestAlimtalkCount, phoneTail) };
};

export { MAX_GUEST_ALIMTALK_SENDS, sendGuestParkedAlimtalk, toGuestAlimtalk };
export type { SendGuestAlimtalkFailure, SendGuestAlimtalkResult };
