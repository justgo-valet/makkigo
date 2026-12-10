import "server-only";

import { prisma } from "database";

import { MERCHANT_SEARCH_RESULT_LIMIT } from "@/libs/merchant/contracts/merchants";

import type { MerchantSearchResponse } from "@/libs/merchant/contracts/merchants";

const searchMerchants = async (
  staffId: number,
  query: string,
): Promise<MerchantSearchResponse> => {
  const merchants = await prisma.merchant.findMany({
    where: {
      deletedAt: null,
      OR: [
        {
          reviewOnly: false,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { address: { contains: query, mode: "insensitive" } },
          ],
        },
        { reviewOnly: true, name: { equals: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      address: true,
      addressDetail: true,
      booth: {
        select: {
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
        myStatus: !membership ? "NONE" : membership.blockedAt ? "BLOCKED" : "REGISTERED",
      };
    }),
  };
};

export { searchMerchants };
