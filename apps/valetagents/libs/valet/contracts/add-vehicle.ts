import { z } from "zod";

const ADDABLE_PLATE_NUMBER_PATTERN = /^(\d{2,3}[가-힣])?\d{4}$/;

const normalizePlateNumber = (value: string) => value.replace(/[\s-]/g, "");

const addVehicleRequestSchema = z
  .object({
    plateNumber: z.string().transform(normalizePlateNumber).pipe(z.string().regex(ADDABLE_PLATE_NUMBER_PATTERN)),
    merchantId: z.number().int().positive().optional(),
  })
  .strict();

export { ADDABLE_PLATE_NUMBER_PATTERN, addVehicleRequestSchema, normalizePlateNumber };
