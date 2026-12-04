import "server-only";

import { findLeaveBlocker, lockMerchantBooths, prisma } from "database";

import type { LeaveBlocker } from "database";

type LeaveMerchantResult = { ok: true } | { ok: false; reason: LeaveBlocker | "MERCHANT_NOT_REGISTERED" };

const leaveMerchant = (staffId: number, merchantId: number): Promise<LeaveMerchantResult> =>
  prisma.$transaction(async (tx) => {
    await lockMerchantBooths(tx, [merchantId], "UPDATE");

    const membership = await tx.boothAgent.findFirst({
      where: { staffId, blockedAt: null, booth: { merchantId } },
      select: { id: true },
    });
    if (!membership) return { ok: false, reason: "MERCHANT_NOT_REGISTERED" };

    const blocker = await findLeaveBlocker(tx, staffId, merchantId);
    if (blocker) return { ok: false, reason: blocker };

    await tx.boothAgent.delete({ where: { id: membership.id } });
    return { ok: true };
  });

export { leaveMerchant };
