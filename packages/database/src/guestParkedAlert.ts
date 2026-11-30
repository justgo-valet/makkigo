import { ACTIVE_VALET_SESSION_STATUSES } from "./valetSession";

import type { Prisma } from "../generated/prisma/client";

export const guestSessionWhere = (
  merchantId: number,
  plateNumber: string,
): Prisma.ValetSessionWhereInput => ({
  plateNumber,
  status: { in: [...ACTIVE_VALET_SESSION_STATUSES] },
  OR: [
    { merchantId },
    { booth: { deletedAt: null, merchants: { some: { merchantId, status: "APPROVED" } } } },
  ],
});
