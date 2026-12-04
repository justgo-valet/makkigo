import { z } from "zod";

const MAX_CAR_PRAISE_LENGTH = 60;

const carPraiseBodySchema = z
  .object({
    message: z.string().trim().min(1).max(MAX_CAR_PRAISE_LENGTH),
    brandId: z.number().int().positive().nullable(),
    modelId: z.number().int().positive().nullable(),
  })
  .strict();

interface CarPraiseBrand {
  id: number;
  name: string;
  models: { id: number; name: string }[];
}

export { carPraiseBodySchema, MAX_CAR_PRAISE_LENGTH };
export type CarPraiseBody = z.input<typeof carPraiseBodySchema>;
export type { CarPraiseBrand };
