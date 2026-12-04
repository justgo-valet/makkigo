import "server-only";

import { activeAgentWhere, prisma } from "database";

import { myBoothWhere } from "@/server/merchant/myMerchants";

type UpdateCompletedFeeResult = { ok: true } | { ok: false; reason: "SESSION_NOT_FOUND" };

const updateCompletedFee = async (
  staffId: number,
  valetSessionId: number,
  fee: number,
): Promise<UpdateCompletedFeeResult> => {
  const session = await prisma.valetSession.findFirst({
    where: { id: valetSessionId, status: "COMPLETED", booth: myBoothWhere(staffId) },
    select: {
      createdAt: true,
      booth: { select: { agents: { where: { staffId, ...activeAgentWhere }, select: { createdAt: true } } } },
    },
  });
  const registeredAt = session?.booth?.agents[0]?.createdAt;
  if (!session || !registeredAt || session.createdAt < registeredAt) {
    return { ok: false, reason: "SESSION_NOT_FOUND" };
  }

  const { count } = await prisma.valetSession.updateMany({
    where: { id: valetSessionId, status: "COMPLETED" },
    data: { actualFee: fee },
  });

  return count > 0 ? { ok: true } : { ok: false, reason: "SESSION_NOT_FOUND" };
};

export { updateCompletedFee };
