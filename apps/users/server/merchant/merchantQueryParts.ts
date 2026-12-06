import "server-only";
import type { Prisma } from "database";

const photoOrder = [
  { sortOrder: "asc" },
  { id: "asc" },
] satisfies Prisma.MerchantPhotoOrderByWithRelationInput[];

/** 업체 부스의 요금표 중 `now` 에 적용 중인 것 하나(없으면 빈 배열). */
const currentFeePolicyArgs = (now: Date) =>
  ({
    where: { effectiveFrom: { lte: now } },
    select: { baseMinutes: true, baseFee: true, extraUnitMinutes: true, extraUnitFee: true },
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    take: 1,
  }) satisfies Prisma.BoothFeePolicyFindManyArgs;

export { currentFeePolicyArgs, photoOrder };
