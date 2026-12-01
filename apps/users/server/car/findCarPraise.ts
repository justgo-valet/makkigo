import "server-only";
import { prisma } from "database";

import { choosePraise } from "@/server/car/choosePraise";

const findCarPraise = async (brandId: number | null, modelId: number | null) => {
  const candidates = await prisma.carPraise.findMany({
    where: {
      OR: [
        { brandId: null, modelId: null },
        ...(brandId === null ? [] : [{ brandId, modelId: null }]),
        ...(modelId === null ? [] : [{ modelId }]),
      ],
    },
    select: { message: true, brandId: true, modelId: true },
  });

  return choosePraise(candidates);
};

export { findCarPraise };
