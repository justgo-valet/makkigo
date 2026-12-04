import "server-only";

import { prisma } from "database";

import type { carPraiseBodySchema, CarPraiseBrand } from "@/libs/carPraise/contracts";
import type { z } from "zod";

type CarPraiseInput = z.output<typeof carPraiseBodySchema>;
type CarPraiseFilter = { kind: "all" } | { kind: "common" } | { kind: "brand"; brandId: number };

const listCarPraiseBrands = async (): Promise<CarPraiseBrand[]> =>
  prisma.carBrand.findMany({
    orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
    select: { id: true, name: true, carModels: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
  }).then((brands) => brands.map(({ carModels, ...brand }) => ({ ...brand, models: carModels })));

const filterWhere = (filter: CarPraiseFilter) => {
  if (filter.kind === "common") return { brandId: null, modelId: null };
  if (filter.kind === "brand") return { brandId: filter.brandId };
  return {};
};

const listCarPraises = (filter: CarPraiseFilter) =>
  prisma.carPraise.findMany({
    where: filterWhere(filter),
    orderBy: [
      { brandId: { sort: "asc", nulls: "first" } },
      { modelId: { sort: "asc", nulls: "first" } },
      { id: "asc" },
    ],
    select: {
      id: true,
      message: true,
      brandId: true,
      modelId: true,
      updatedAt: true,
      brand: { select: { name: true } },
      model: { select: { name: true } },
    },
  });

const isValidTarget = async ({ brandId, modelId }: CarPraiseInput) => {
  if (modelId !== null) {
    const model = await prisma.carModel.findUnique({ where: { id: modelId }, select: { brandId: true } });
    return model?.brandId === brandId;
  }
  if (brandId !== null) return (await prisma.carBrand.count({ where: { id: brandId } })) === 1;
  return true;
};

const createCarPraise = async (input: CarPraiseInput) => {
  if (!(await isValidTarget(input))) return { ok: false, reason: "TARGET_NOT_FOUND" } as const;
  const praise = await prisma.carPraise.create({ data: input, select: { id: true } });
  return { ok: true, id: praise.id } as const;
};

const updateCarPraise = async (praiseId: number, input: CarPraiseInput) => {
  if (!(await isValidTarget(input))) return { ok: false, reason: "TARGET_NOT_FOUND" } as const;
  const { count } = await prisma.carPraise.updateMany({ where: { id: praiseId }, data: input });
  return count === 1 ? ({ ok: true } as const) : ({ ok: false, reason: "NOT_FOUND" } as const);
};

const deleteCarPraise = async (praiseId: number) => {
  const { count } = await prisma.carPraise.deleteMany({ where: { id: praiseId } });
  return count === 1;
};

export { createCarPraise, deleteCarPraise, listCarPraiseBrands, listCarPraises, updateCarPraise };
export type { CarPraiseFilter };
