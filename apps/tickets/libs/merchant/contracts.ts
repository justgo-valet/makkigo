import { z } from "zod";

import { MAX_TICKET_IMAGE_BYTES, ticketImageMimeTypes } from "@/libs/ticket/contracts";

const MAX_FEE = 1_000_000;
const MAX_BOOTH_PHOTOS = 5;
const MAX_BOOTH_PHOTO_BYTES = MAX_TICKET_IMAGE_BYTES;
const boothPhotoMimeTypes = ticketImageMimeTypes;

const feePolicySchema = z
  .object({
    baseMinutes: z.number().int().min(60).max(1440).multipleOf(60),
    baseFee: z.number().int().min(0).max(MAX_FEE),
    extraUnitMinutes: z.number().int().min(1).max(180),
    extraUnitFee: z.number().int().min(0).max(MAX_FEE),
  })
  .strict();

const boothPhotoPresignBodySchema = z
  .object({
    contentType: z.enum(boothPhotoMimeTypes),
    size: z.number().int().min(1).max(MAX_BOOTH_PHOTO_BYTES),
  })
  .strict();

const boothPhotoCompleteBodySchema = z
  .object({
    key: z.string().regex(/^booths\/staging\/merchants\/\d+\/[0-9a-f-]{36}\.(jpg|png|webp)$/),
    size: z.number().int().min(1).max(MAX_BOOTH_PHOTO_BYTES),
  })
  .strict();

const boothPhotoOrderBodySchema = z
  .object({ photoIds: z.array(z.number().int().positive()).max(MAX_BOOTH_PHOTOS) })
  .strict();

export {
  MAX_BOOTH_PHOTO_BYTES,
  MAX_BOOTH_PHOTOS,
  MAX_FEE,
  boothPhotoCompleteBodySchema,
  boothPhotoMimeTypes,
  boothPhotoOrderBodySchema,
  boothPhotoPresignBodySchema,
  feePolicySchema,
};
export type FeePolicy = z.infer<typeof feePolicySchema>;
