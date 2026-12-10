import "server-only";

import { ensureMerchantBooth, findLatestTicketVersionId, Prisma, prisma } from "database";

import { hasStaffLocationConsent } from "@/server/consent/staffConsents";
import { distanceMeters, isWithinRegisterRadius } from "@/server/merchant/registerDistance";
import { parseWorkTime } from "@/server/staff/workTime";

import type { RegisterMerchantBody } from "@/libs/merchant/contracts/merchants";

type RegisterMerchantFailure =
  | "AUTH_REQUIRED"
  | "VALET_AGENT_REQUIRED"
  | "LOCATION_CONSENT_REQUIRED"
  | "MERCHANT_NOT_FOUND"
  | "MERCHANT_LOCATION_MISSING"
  | "TOO_FAR"
  | "TICKET_DESIGN_REQUIRED"
  | "BANK_ACCOUNT_REQUIRED"
  | "FEE_POLICY_REQUIRED"
  | "NAME_REQUIRED"
  | "WORK_TIME_REQUIRED"
  | "MERCHANT_BLOCKED"
  | "ALREADY_REGISTERED";

type RegisterMerchantResult =
  | { ok: true }
  | { ok: false; reason: RegisterMerchantFailure; distanceMeters?: number };

class RegisterMerchantError extends Error {
  constructor(
    readonly reason: RegisterMerchantFailure,
    readonly distanceMeters?: number,
  ) {
    super(reason);
  }
}

const registerMerchant = async (
  staffId: number,
  { merchantIds, name, workStartTime, workEndTime, bankAccount, feePolicy, location }: RegisterMerchantBody,
  now = new Date(),
): Promise<RegisterMerchantResult> => {
  if (!(await hasStaffLocationConsent(staffId))) return { ok: false, reason: "LOCATION_CONSENT_REQUIRED" };
  await prisma.locationUseLog.create({ data: { staffId, purpose: "MERCHANT_REGISTRATION" }, select: { id: true } });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM staff WHERE id = ${staffId} FOR UPDATE`;
      const staff = await tx.staff.findFirst({
        where: { id: staffId, deletedAt: null },
        select: {
          role: true,
          name: true,
          workStartTime: true,
          bankAccounts: { select: { id: true }, take: 1 },
          feePolicies: { select: { id: true }, take: 1 },
        },
      });
      if (!staff) throw new RegisterMerchantError("AUTH_REQUIRED");
      if (staff.role !== "VALET_AGENT") throw new RegisterMerchantError("VALET_AGENT_REQUIRED");

      const merchants = await tx.merchant.findMany({
        where: { id: { in: merchantIds }, deletedAt: null },
        select: { latitude: true, longitude: true, reviewOnly: true },
      });
      if (merchants.length !== merchantIds.length) throw new RegisterMerchantError("MERCHANT_NOT_FOUND");
      // 티켓 디자인이 없는 업체에 등록하면 주차 완료를 해도 고객 · 기사 화면에 티켓이 나오지 않는다.
      for (const merchantId of merchantIds) {
        if ((await findLatestTicketVersionId(tx, merchantId)) === null) {
          throw new RegisterMerchantError("TICKET_DESIGN_REQUIRED");
        }
      }
      let farthest = 0;
      for (const { latitude, longitude } of merchants.filter(({ reviewOnly }) => !reviewOnly)) {
        if (latitude === null || longitude === null) throw new RegisterMerchantError("MERCHANT_LOCATION_MISSING");
        farthest = Math.max(farthest, distanceMeters(location, { latitude, longitude }));
      }
      if (!isWithinRegisterRadius(farthest, location.accuracy)) {
        throw new RegisterMerchantError("TOO_FAR", Math.round(farthest));
      }
      if (!bankAccount && staff.bankAccounts.length === 0) {
        throw new RegisterMerchantError("BANK_ACCOUNT_REQUIRED");
      }
      if (!feePolicy && staff.feePolicies.length === 0) throw new RegisterMerchantError("FEE_POLICY_REQUIRED");
      if (!name && !staff.name) throw new RegisterMerchantError("NAME_REQUIRED");
      if (!workStartTime && !staff.workStartTime) throw new RegisterMerchantError("WORK_TIME_REQUIRED");

      for (const merchantId of merchantIds.toSorted((a, b) => a - b)) {
        const boothId = await ensureMerchantBooth(tx, merchantId);
        const existing = await tx.boothAgent.findUnique({
          where: { boothId_staffId: { boothId, staffId } },
          select: { blockedAt: true },
        });
        if (existing?.blockedAt) throw new RegisterMerchantError("MERCHANT_BLOCKED");
        if (existing) throw new RegisterMerchantError("ALREADY_REGISTERED");

        await tx.boothAgent.create({ data: { boothId, staffId }, select: { id: true } });
      }
      await tx.staff.update({
        where: { id: staffId },
        data: {
          ...(name && { name }),
          ...(workStartTime &&
            workEndTime && {
              workStartTime: parseWorkTime(workStartTime),
              workEndTime: parseWorkTime(workEndTime),
              notificationsUpdatedAt: now,
            }),
        },
        select: { id: true },
      });
      if (bankAccount) {
        await tx.staffBankAccount.create({
          data: { staffId, ...bankAccount, effectiveFrom: now },
          select: { id: true },
        });
      }
      if (feePolicy) {
        await tx.staffFeePolicy.create({ data: { staffId, ...feePolicy, effectiveFrom: now }, select: { id: true } });
      }
    });
  } catch (error) {
    if (error instanceof RegisterMerchantError) {
      return { ok: false, reason: error.reason, distanceMeters: error.distanceMeters };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "ALREADY_REGISTERED" };
    }
    throw error;
  }

  return { ok: true };
};

export { registerMerchant };
