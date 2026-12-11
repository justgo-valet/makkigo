import "server-only";
import { prisma } from "database";

import type { Prisma } from "database";

const isVehicleNumberAvailable = async (userId: number, vehicleNumber: string) => {
  const vehicle = await prisma.vehicle.findUnique({
    where: { plateNumber: vehicleNumber },
    select: { userId: true, user: { select: { deletedAt: true } } },
  });

  return !vehicle || vehicle.userId === userId || vehicle.user.deletedAt !== null;
};

const releaseWithdrawnUserVehicle = (tx: Prisma.TransactionClient, vehicleNumber: string) =>
  tx.vehicle.deleteMany({
    where: { plateNumber: vehicleNumber, user: { deletedAt: { not: null } } },
  });

export { isVehicleNumberAvailable, releaseWithdrawnUserVehicle };
