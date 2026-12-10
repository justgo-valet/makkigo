import { z } from "zod";

import { staffNameSchema } from "@/libs/auth/contracts/staff-name";
import { bankAccountSchema, feePolicySchema, workTimeSchema } from "@/libs/staff/contracts/settings";

const MERCHANT_SEARCH_QUERY_MAX_LENGTH = 50;
const MERCHANT_SEARCH_RESULT_LIMIT = 20;

const merchantSearchQuerySchema = z.string().trim().min(1).max(MERCHANT_SEARCH_QUERY_MAX_LENGTH);

const myMerchantSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  address: z.string(),
  addressDetail: z.string().nullable(),
});

const merchantSearchItemSchema = myMerchantSchema.extend({
  myStatus: z.enum(["REGISTERED", "BLOCKED", "NONE"]),
});

const merchantSearchResponseSchema = z.object({ items: z.array(merchantSearchItemSchema) });

const REGISTER_MERCHANT_MAX_COUNT = 10;

const merchantIdSchema = z.number().int().positive();

const REGISTER_RADIUS_METERS = 50;

const registerLocationSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(100_000),
  })
  .strict();

const registerMerchantBodySchema = z
  .object({
    merchantIds: z
      .array(merchantIdSchema)
      .min(1)
      .max(REGISTER_MERCHANT_MAX_COUNT)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    merchantId: merchantIdSchema.optional(),
    name: staffNameSchema.optional(),
    workStartTime: workTimeSchema.optional(),
    workEndTime: workTimeSchema.optional(),
    bankAccount: bankAccountSchema.optional(),
    feePolicy: feePolicySchema.optional(),
    location: registerLocationSchema,
  })
  .strict()
  .refine(
    ({ workStartTime, workEndTime }) =>
      (workStartTime === undefined) === (workEndTime === undefined) &&
      (workStartTime === undefined || workStartTime !== workEndTime),
  )
  .refine(({ merchantId, merchantIds }) => (merchantId === undefined) !== (merchantIds === undefined))
  .transform(({ merchantId, merchantIds, ...rest }) => ({ ...rest, merchantIds: merchantIds ?? [merchantId!] }));

export {
  MERCHANT_SEARCH_QUERY_MAX_LENGTH,
  MERCHANT_SEARCH_RESULT_LIMIT,
  REGISTER_MERCHANT_MAX_COUNT,
  REGISTER_RADIUS_METERS,
  merchantSearchQuerySchema,
  merchantSearchResponseSchema,
  registerMerchantBodySchema,
};
export type MerchantSearchItem = z.infer<typeof merchantSearchItemSchema>;
export type MerchantSearchResponse = z.infer<typeof merchantSearchResponseSchema>;
export type MyMerchant = z.infer<typeof myMerchantSchema>;
export type RegisterLocation = z.infer<typeof registerLocationSchema>;
export type RegisterMerchantBody = z.infer<typeof registerMerchantBodySchema>;
