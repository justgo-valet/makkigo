import "server-only";
import { ticketDesignSchema } from "@makkigo/ticket-design";
import { findLatestTicketVersionId, findLuckyEventAt, prisma, usableMerchantWhere } from "database";

import { toGuestAlimtalk } from "@/server/guest/guestAlimtalk";
import { findGuestSessionWhere } from "@/server/guest/guestSession";
import { findSessionView } from "@/server/valet/getCurrentSession";
import { requestPickupWhere } from "@/server/valet/requestPickup";

import type {
  GuestMerchantResponse,
  GuestPickupRequest,
  GuestSessionResponse,
} from "@/libs/guest/contracts/guest";

const GUEST_CONSENT_TYPES = ["TERMS_OF_SERVICE", "PRIVACY_THIRD_PARTY"] as const;

const findGuestMerchant = (merchantId: number) =>
  prisma.merchant.findFirst({
    where: { id: merchantId, ...usableMerchantWhere },
    select: { id: true, name: true },
  });

const findTicketDesign = async (ticketVersionId: number | null) => {
  if (ticketVersionId === null) return null;
  const version = await prisma.ticketVersion.findUnique({
    where: { id: ticketVersionId },
    select: { design: true },
  });
  const design = ticketDesignSchema.safeParse(version?.design);
  return design.success ? design.data : null;
};

const findLatestTicketDesign = async (merchantId: number) =>
  findTicketDesign(await findLatestTicketVersionId(prisma, merchantId));

const getGuestMerchant = async (merchantId: number): Promise<GuestMerchantResponse | null> => {
  const merchant = await findGuestMerchant(merchantId);
  if (!merchant) return null;
  return { merchant, ticket: await findLatestTicketDesign(merchant.id) };
};

// 지금 이 업체에 진행 중인 고객 행운 스크래치. 비회원은 긁을 수 없어 앱 가입 안내에만 쓴다
const getGuestLuckyEvent = async (
  merchantId: number,
  now: Date = new Date(),
): Promise<{ endsAt: Date } | null> => {
  const event = await findLuckyEventAt(prisma, "CUSTOMER", merchantId, now);
  return event ? { endsAt: event.endsAt } : null;
};

const getGuestSession = async (
  merchantId: number,
  plateNumber: string,
  now: Date = new Date(),
): Promise<GuestSessionResponse | null> => {
  if (!(await findGuestMerchant(merchantId))) return null;
  const where = await findGuestSessionWhere(merchantId, plateNumber);
  const session = where && (await findSessionView(where, now));
  if (!session) return null;

  const { ticketVersionId, userId, guestAlimtalkCount, guestAlimtalkPhoneTail } =
    await prisma.valetSession.findUniqueOrThrow({
      where: { id: session.id },
      select: {
        ticketVersionId: true,
        userId: true,
        guestAlimtalkCount: true,
        guestAlimtalkPhoneTail: true,
      },
    });
  const ticket =
    ticketVersionId !== null
      ? await findTicketDesign(ticketVersionId)
      : await findLatestTicketDesign(merchantId);

  // 회원 세션은 앱 알림으로 안내하므로 알림톡 입력을 보여주지 않는다
  const alimtalk =
    userId === null ? toGuestAlimtalk(guestAlimtalkCount, guestAlimtalkPhoneTail) : null;

  return { session, ticket, alimtalk };
};

const requestGuestPickup = async (
  merchantId: number,
  { plateNumber, documentVersion }: GuestPickupRequest,
  now: Date = new Date(),
) => {
  if (!(await findGuestMerchant(merchantId))) return null;
  const where = await findGuestSessionWhere(merchantId, plateNumber);
  if (!where) return { ok: false, reason: "SESSION_NOT_FOUND" } as const;
  return requestPickupWhere(where, now, {
    consents: GUEST_CONSENT_TYPES.map((type) => ({ type, documentVersion })),
  });
};

export { getGuestLuckyEvent, getGuestMerchant, getGuestSession, requestGuestPickup };
