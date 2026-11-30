import { Prisma } from "../generated/prisma/client";
import { ACTIVE_VALET_SESSION_STATUSES } from "./valetSession";
import type { ValetFeePolicy } from "./valetFee";

export type LeaveBlocker = "PARKED_SESSION_ACTIVE" | "LAST_AGENT_WITH_ACTIVE_SESSION";

export const activeAgentWhere = {
  blockedAt: null,
  staff: { deletedAt: null },
} satisfies Prisma.BoothAgentWhereInput;

export const usableMerchantWhere = {
  deletedAt: null,
  booth: { agents: { some: activeAgentWhere } },
} satisfies Prisma.MerchantWhereInput;

export const ensureMerchantBooth = async (client: Prisma.TransactionClient, merchantId: number) => {
  await client.$executeRaw`
    INSERT INTO booths (merchant_id, updated_at)
    VALUES (${merchantId}, CURRENT_TIMESTAMP)
    ON CONFLICT (merchant_id) DO NOTHING`;
  const booth = await client.booth.findUniqueOrThrow({ where: { merchantId }, select: { id: true } });
  return booth.id;
};

export const lockMerchantBooths = async (
  tx: Prisma.TransactionClient,
  merchantIds: number[],
  mode: "SHARE" | "UPDATE",
) => {
  if (merchantIds.length === 0) return [];
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM booths
    WHERE merchant_id = ANY(${merchantIds}::int[])
    ORDER BY id
    FOR ${Prisma.raw(mode)}`;
  return rows.map(({ id }) => id);
};

export const findLeaveBlocker = async (
  tx: Prisma.TransactionClient,
  staffId: number,
  merchantId: number,
): Promise<LeaveBlocker | null> => {
  const parkedSession = await tx.valetSession.findFirst({
    where: {
      merchantId,
      parkedById: staffId,
      status: { in: ["PARKED", "PICKUP_REQUESTED", "PICKUP_PREPARING"] },
    },
    select: { id: true },
  });
  if (parkedSession) return "PARKED_SESSION_ACTIVE";

  const agents = await tx.boothAgent.findMany({
    where: { ...activeAgentWhere, booth: { merchantId } },
    select: { staffId: true },
    take: 2,
  });
  if (agents.length !== 1 || agents[0]?.staffId !== staffId) return null;

  const activeSession = await tx.valetSession.findFirst({
    where: { merchantId, status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } },
    select: { id: true },
  });
  return activeSession ? "LAST_AGENT_WITH_ACTIVE_SESSION" : null;
};

export const findStaffBankAccount = (
  client: Prisma.TransactionClient,
  staffId: number,
  now: Date,
) =>
  client.staffBankAccount.findFirst({
    where: { staffId, effectiveFrom: { lte: now } },
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    select: { bankName: true, accountNumber: true, accountHolder: true },
  });

export const saveMerchantFeePolicy = async (
  tx: Prisma.TransactionClient,
  merchantId: number,
  policy: ValetFeePolicy,
) => {
  const boothId = await ensureMerchantBooth(tx, merchantId);
  await tx.boothFeePolicy.create({
    data: {
      boothId,
      baseMinutes: policy.baseMinutes,
      baseFee: policy.baseFee,
      extraUnitMinutes: policy.extraUnitMinutes,
      extraUnitFee: policy.extraUnitFee,
    },
    select: { id: true },
  });
};
