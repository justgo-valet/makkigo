import "server-only";

import { ACTIVE_VALET_SESSION_STATUSES, prisma, usableMerchantWhere } from "database";

const startOfSeoulDay = (now: Date) => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
  return new Date(`${day}T00:00:00+09:00`);
};

export const readDashboard = async () => {
  const [merchants, merchantAdmins, registeredAgents, merchantsWithAgents, users, todaySessions, activeSessions, pendingAccountRequests, recentSessions] =
    await prisma.$transaction([
      prisma.merchant.count({ where: { deletedAt: null } }),
      prisma.merchantAdmin.count({ where: { disabledAt: null } }),
      prisma.staff.count({
        where: { deletedAt: null, boothMemberships: { some: { blockedAt: null, booth: { merchant: { deletedAt: null } } } } },
      }),
      prisma.merchant.count({ where: usableMerchantWhere }),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.valetSession.count({ where: { createdAt: { gte: startOfSeoulDay(new Date()) } } }),
      prisma.valetSession.count({ where: { status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } } }),
      prisma.merchantAccountRequest.count({ where: { status: "PENDING" } }),
      prisma.valetSession.findMany({
        orderBy: { id: "desc" },
        take: 10,
        select: {
          id: true,
          status: true,
          plateNumber: true,
          createdAt: true,
          merchant: { select: { name: true } },
        },
      }),
    ]);
  return {
    counts: { merchants, merchantAdmins, registeredAgents, merchantsWithAgents, users, todaySessions, activeSessions, pendingAccountRequests },
    recentSessions,
  };
};
