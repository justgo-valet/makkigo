import "server-only";

import { prisma } from "database";

import { MERCHANT_SEARCH_RESULT_LIMIT } from "@/libs/merchant/contracts/merchants";

import type { MerchantSearchResponse } from "@/libs/merchant/contracts/merchants";

const searchMerchants = async (
  staffId: number,
  query: string,
  now = new Date(),
): Promise<MerchantSearchResponse> => {
  const merchants = await prisma.merchant.findMany({
    where: {
      deletedAt: null,
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { address: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      address: true,
      addressDetail: true,
      booth: {
        select: {
          feePolicies: {
            where: { effectiveFrom: { lte: now } },
            orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
            take: 1,
            select: { baseMinutes: true, baseFee: true, extraUnitMinutes: true, extraUnitFee: true },
          },
          agents: { where: { staffId }, select: { blockedAt: true }, take: 1 },
        },
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: MERCHANT_SEARCH_RESULT_LIMIT,
  });

  return {
    items: merchants.map(({ booth, ...merchant }) => {
      const membership = booth?.agents[0];
      return {
        ...merchant,
        feePolicy: booth?.feePolicies[0] ?? null,
        myStatus: !membership ? "NONE" : membership.blockedAt ? "BLOCKED" : "REGISTERED",
      };
    }),
  };
};

export { searchMerchants };
