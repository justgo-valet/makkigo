import "server-only";
import { ACTIVE_VALET_SESSION_STATUSES, prisma } from "database";

import type { Prisma } from "database";

const findGuestSessionWhere = async (
  merchantId: number,
  plateNumber: string,
): Promise<Prisma.ValetSessionWhereInput | null> => {
  const active = { merchantId, status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } };
  const findId = (plate: string) =>
    prisma.valetSession.findFirst({
      where: { ...active, plateNumber: plate },
      select: { id: true },
    });
  const session = (await findId(plateNumber)) ?? (await findId(plateNumber.slice(-4)));
  return session && { ...active, id: session.id };
};

export { findGuestSessionWhere };
