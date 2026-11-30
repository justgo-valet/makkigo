import "server-only";

import { activeAgentWhere, prisma } from "database";

import type { Prisma } from "database";

const myMembershipWhere = (staffId: number) =>
  ({
    staffId,
    ...activeAgentWhere,
    booth: { merchant: { deletedAt: null } },
  }) satisfies Prisma.BoothAgentWhereInput;

const myBoothWhere = (staffId: number) =>
  ({
    merchant: { deletedAt: null },
    agents: { some: { staffId, ...activeAgentWhere } },
  }) satisfies Prisma.BoothWhereInput;

const myMerchantWhere = (staffId: number) =>
  ({
    deletedAt: null,
    booth: { agents: { some: { staffId, ...activeAgentWhere } } },
  }) satisfies Prisma.MerchantWhereInput;

const listMyMemberships = async (staffId: number) => {
  const memberships = await prisma.boothAgent.findMany({
    where: myMembershipWhere(staffId),
    orderBy: { booth: { merchant: { name: "asc" } } },
    select: {
      boothId: true,
      createdAt: true,
      booth: {
        select: { merchant: { select: { id: true, name: true, address: true, addressDetail: true } } },
      },
    },
  });
  return memberships.flatMap(({ boothId, createdAt, booth }) =>
    booth.merchant ? [{ boothId, createdAt, merchant: booth.merchant }] : [],
  );
};

const listMyMerchants = async (staffId: number) =>
  (await listMyMemberships(staffId)).map(({ merchant }) => merchant);

const hasMyMerchant = async (staffId: number) =>
  (await prisma.boothAgent.count({ where: myMembershipWhere(staffId), take: 1 })) > 0;

export { hasMyMerchant, listMyMemberships, listMyMerchants, myBoothWhere, myMembershipWhere, myMerchantWhere };
