import { z } from "zod";

import { staffNameSchema } from "@/libs/auth/contracts/staff-name";
import { bankAccountSchema, workTimeSchema } from "@/libs/staff/contracts/settings";

const MERCHANT_SEARCH_QUERY_MAX_LENGTH = 50;
const MERCHANT_SEARCH_RESULT_LIMIT = 20;

const merchantSearchQuerySchema = z.string().trim().min(1).max(MERCHANT_SEARCH_QUERY_MAX_LENGTH);

const feePolicySchema = z.object({
  baseMinutes: z.number().int(),
  baseFee: z.number().int(),
  extraUnitMinutes: z.number().int(),
  extraUnitFee: z.number().int(),
});

const myMerchantSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  address: z.string(),
  addressDetail: z.string().nullable(),
});

const merchantSearchItemSchema = myMerchantSchema.extend({
  feePolicy: feePolicySchema.nullable(),
  myStatus: z.enum(["REGISTERED", "BLOCKED", "NONE"]),
});

const merchantSearchResponseSchema = z.object({ items: z.array(merchantSearchItemSchema) });
const myMerchantListResponseSchema = z.object({ items: z.array(myMerchantSchema) });

const registerMerchantBodySchema = z
  .object({
    merchantId: z.number().int().positive(),
    name: staffNameSchema.optional(),
    workStartTime: workTimeSchema.optional(),
    workEndTime: workTimeSchema.optional(),
    bankAccount: bankAccountSchema.optional(),
  })
  .strict()
  .refine(
    ({ workStartTime, workEndTime }) =>
      (workStartTime === undefined) === (workEndTime === undefined) &&
      (workStartTime === undefined || workStartTime !== workEndTime),
  );

export {
  MERCHANT_SEARCH_QUERY_MAX_LENGTH,
  MERCHANT_SEARCH_RESULT_LIMIT,
  merchantSearchQuerySchema,
  merchantSearchResponseSchema,
  myMerchantListResponseSchema,
  registerMerchantBodySchema,
};
export type FeePolicy = z.infer<typeof feePolicySchema>;
export type MerchantSearchItem = z.infer<typeof merchantSearchItemSchema>;
export type MerchantSearchResponse = z.infer<typeof merchantSearchResponseSchema>;
export type MyMerchant = z.infer<typeof myMerchantSchema>;
export type RegisterMerchantBody = z.infer<typeof registerMerchantBodySchema>;
