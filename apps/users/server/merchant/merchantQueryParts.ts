import "server-only";
import { activeAgentWhere } from "database";

import type { FeeRange } from "@/libs/merchant/contracts/merchantDetail";
import type { Prisma, ValetFeePolicy } from "database";

const photoOrder = [
  { sortOrder: "asc" },
  { id: "asc" },
] satisfies Prisma.MerchantPhotoOrderByWithRelationInput[];

const agentFeePoliciesArgs = (now: Date) =>
  ({
    where: activeAgentWhere,
    select: {
      staff: {
        select: {
          feePolicies: {
            where: { effectiveFrom: { lte: now } },
            select: {
              baseMinutes: true,
              baseFee: true,
              extraUnitMinutes: true,
              extraUnitFee: true,
            },
            orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
            take: 1,
          },
        },
      },
    },
  }) satisfies Prisma.BoothAgentFindManyArgs;

const toFeeRange = (agents: { staff: { feePolicies: ValetFeePolicy[] } }[]): FeeRange | null => {
  const policies = agents.flatMap(({ staff }) => staff.feePolicies);
  if (policies.length === 0) return null;
  const range = (key: keyof ValetFeePolicy) => {
    const values = policies.map((policy) => policy[key]);
    return { min: Math.min(...values), max: Math.max(...values) };
  };
  return {
    baseMinutes: range("baseMinutes"),
    baseFee: range("baseFee"),
    extraUnitMinutes: range("extraUnitMinutes"),
    extraUnitFee: range("extraUnitFee"),
  };
};

export { agentFeePoliciesArgs, photoOrder, toFeeRange };
