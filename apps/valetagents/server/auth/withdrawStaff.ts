import "server-only";
import { findLeaveBlocker, lockMerchantBooths, prisma } from "database";

import { revokeAppleTokens } from "@/server/auth/revokeAppleTokens";

import type { WithdrawErrorCode } from "@/libs/auth/contracts/withdraw";

type WithdrawStaffResult = { ok: true } | { ok: false; reason: WithdrawErrorCode };

class ActiveValetSessionError extends Error {}

const withdrawStaff = async (staffId: number): Promise<WithdrawStaffResult> => {
  const now = new Date();
  const appleAccounts = await prisma.staffSocialAccount.findMany({
    where: { staffId, provider: "APPLE", providerRefreshToken: { not: null } },
    select: { providerRefreshToken: true, providerClientId: true },
  });

  try {
    await prisma.$transaction(async (tx) => {
      const memberships = await tx.boothAgent.findMany({
        where: { staffId },
        select: { booth: { select: { merchantId: true } } },
      });
      const merchantIds = memberships.flatMap(({ booth }) => (booth.merchantId ? [booth.merchantId] : []));
      await lockMerchantBooths(tx, merchantIds, "UPDATE");

      for (const merchantId of merchantIds) {
        if (await findLeaveBlocker(tx, staffId, merchantId)) throw new ActiveValetSessionError();
      }

      await tx.boothAgent.deleteMany({ where: { staffId } });
      await tx.staffBankAccount.deleteMany({ where: { staffId } });
      await tx.staffSocialAccount.deleteMany({ where: { staffId } });
      await tx.staffLoginCode.deleteMany({ where: { staffId } });
      await tx.pushDevice.deleteMany({ where: { staffId } });
      await tx.notification.deleteMany({ where: { staffId } });
      await tx.staffRefreshToken.updateMany({
        where: { staffId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.staff.update({
        where: { id: staffId },
        data: { deletedAt: now, name: null, phone: null },
      });
    });
  } catch (error) {
    if (error instanceof ActiveValetSessionError) {
      return { ok: false, reason: "ACTIVE_VALET_SESSION" };
    }
    throw error;
  }

  // 데이터를 다 지운 뒤에 애플에 연결 해제를 요청한다 (App Store 심사 5.1.1(v)).
  await revokeAppleTokens(appleAccounts);

  return { ok: true };
};

export { withdrawStaff };
