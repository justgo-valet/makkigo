import { z } from "zod";

import { feeRangeSchema } from "@/libs/merchant/contracts/merchantDetail";

const mapMerchantSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  address: z.string(),
  addressDetail: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  photoUrl: z.string().nullable(),
  feeRange: feeRangeSchema.nullable(),
});

const mapMerchantsResponseSchema = z.object({ merchants: z.array(mapMerchantSchema) });

type MapMerchant = z.infer<typeof mapMerchantSchema>;
type MapMerchantsResponse = z.infer<typeof mapMerchantsResponseSchema>;

export { mapMerchantSchema, mapMerchantsResponseSchema };
export type { MapMerchant, MapMerchantsResponse };
