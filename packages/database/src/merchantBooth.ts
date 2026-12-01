import { Prisma } from "../generated/prisma/client";
import { ACTIVE_VALET_SESSION_STATUSES, PARKED_VALET_SESSION_STATUSES } from "./valetSession";
import type { ValetFeePolicy } from "./valetFee";

export const MAX_BOOTH_PHOTOS = 5;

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

export const hasActiveParkedSession = async (tx: Prisma.TransactionClient, staffId: number) => {
  const session = await tx.valetSession.findFirst({
    where: {
      parkedById: staffId,
      status: { in: [...PARKED_VALET_SESSION_STATUSES] },
      booth: { agents: { some: { staffId, blockedAt: null } } },
    },
    select: { id: true },
  });
  return session !== null;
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
      status: { in: [...PARKED_VALET_SESSION_STATUSES] },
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

export const blockMerchantAgent = async (
  tx: Prisma.TransactionClient,
  merchantId: number,
  staffId: number,
) => {
  const [boothId] = await lockMerchantBooths(tx, [merchantId], "UPDATE");
  if (!boothId) return null;
  const agent = await tx.boothAgent.findFirst({
    where: { boothId, staffId, ...activeAgentWhere },
    select: { id: true },
  });
  if (!agent) return null;
  const warning = await findLeaveBlocker(tx, staffId, merchantId);
  await tx.boothAgent.update({ where: { id: agent.id }, data: { blockedAt: new Date() } });
  return { warning };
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

export const addMerchantBoothPhoto = async (
  tx: Prisma.TransactionClient,
  merchantId: number,
  path: string,
) => {
  const locked = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM merchants WHERE id = ${merchantId} AND deleted_at IS NULL FOR UPDATE`;
  if (locked.length === 0) return { kind: "MERCHANT_NOT_FOUND" as const };
  const boothId = await ensureMerchantBooth(tx, merchantId);
  const existing = await tx.boothPhoto.findFirst({ where: { boothId, path }, select: { id: true } });
  if (existing) return { kind: "COMPLETE" as const, id: existing.id };
  const photos = await tx.boothPhoto.aggregate({ where: { boothId }, _count: true, _max: { sortOrder: true } });
  if (photos._count >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };
  const photo = await tx.boothPhoto.create({
    data: { boothId, path, sortOrder: (photos._max.sortOrder ?? -1) + 1 },
    select: { id: true },
  });
  return { kind: "COMPLETE" as const, id: photo.id };
};

export const reorderMerchantBoothPhotos = async (
  tx: Prisma.TransactionClient,
  merchantId: number,
  photoIds: number[],
) => {
  const photos = await tx.boothPhoto.findMany({ where: { booth: { merchantId } }, select: { id: true } });
  const current = new Set(photos.map(({ id }) => id));
  if (photoIds.length !== current.size || new Set(photoIds).size !== photoIds.length) return false;
  if (!photoIds.every((id) => current.has(id))) return false;
  for (const [sortOrder, id] of photoIds.entries()) {
    await tx.boothPhoto.update({ where: { id }, data: { sortOrder } });
  }
  return true;
};

export const deleteMerchantBoothPhoto = async (
  client: Prisma.TransactionClient,
  merchantId: number,
  photoId: number,
) => {
  const where = { id: photoId, booth: { merchantId } };
  const photo = await client.boothPhoto.findFirst({ where, select: { path: true } });
  if (!photo) return null;
  const { count } = await client.boothPhoto.deleteMany({ where });
  return count === 0 ? null : { path: photo.path };
};
