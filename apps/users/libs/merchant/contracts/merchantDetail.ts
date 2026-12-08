import { z } from "zod";

const merchantIdSchema = z.coerce.number().int().positive();

const valueRangeSchema = z.object({ min: z.number().int(), max: z.number().int() });

const feeRangeSchema = z.object({
  baseMinutes: valueRangeSchema,
  baseFee: valueRangeSchema,
  extraUnitMinutes: valueRangeSchema,
  extraUnitFee: valueRangeSchema,
});

const merchantDetailSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  address: z.string(),
  addressDetail: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  photoUrls: z.array(z.string()),
  available: z.boolean(),
  booth: z
    .object({
      photoUrls: z.array(z.string()),
      feeRange: feeRangeSchema.nullable(),
    })
    .nullable(),
});

type ValueRange = z.infer<typeof valueRangeSchema>;
type FeeRange = z.infer<typeof feeRangeSchema>;
type MerchantDetail = z.infer<typeof merchantDetailSchema>;

export { feeRangeSchema, merchantDetailSchema, merchantIdSchema };
export type { FeeRange, MerchantDetail, ValueRange };
