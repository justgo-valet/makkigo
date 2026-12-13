import { ticketDesignSchema } from "@makkigo/ticket-design";
import { z } from "zod";

import { currentSessionSchema } from "@/libs/valet/contracts/currentSession";

const PLATE_NUMBER_PATTERN = /^\d{2,3}[가-힣]\d{4}$/;

const normalizePlateNumber = (value: string) => value.replace(/[\s-]/g, "");

const guestMerchantIdSchema = z.coerce.number().int().positive();

const plateNumberSchema = z
  .string()
  .transform(normalizePlateNumber)
  .pipe(z.string().regex(PLATE_NUMBER_PATTERN));

const guestSessionRequestSchema = z.object({ plateNumber: plateNumberSchema }).strict();

const guestPickupRequestSchema = z
  .object({
    plateNumber: plateNumberSchema,
    agreed: z.literal(true),
    documentVersion: z.string().trim().min(1).max(20),
  })
  .strict();

const PHONE_NUMBER_PATTERN = /^01[016789]\d{7,8}$/;

const normalizePhoneNumber = (value: string) => value.replace(/[\s-]/g, "");

const phoneNumberSchema = z
  .string()
  .transform(normalizePhoneNumber)
  .pipe(z.string().regex(PHONE_NUMBER_PATTERN));

// 비회원 주차 완료 알림톡 받을 번호. 번호는 보내는 데만 쓰고 저장하지 않는다
const guestAlimtalkRequestSchema = z
  .object({
    plateNumber: plateNumberSchema,
    phoneNumber: phoneNumberSchema,
    agreed: z.literal(true),
    documentVersion: z.string().trim().min(1).max(20),
  })
  .strict();

const guestAlimtalkSchema = z.object({
  sentCount: z.number().int().min(0),
  phoneTail: z.string().nullable(),
  canSend: z.boolean(),
});

const guestMerchantResponseSchema = z.object({
  merchant: z.object({ id: z.number().int(), name: z.string() }),
  ticket: ticketDesignSchema.nullable(),
});

const guestSessionResponseSchema = z.object({
  session: currentSessionSchema,
  ticket: ticketDesignSchema.nullable(),
  alimtalk: guestAlimtalkSchema.nullable().default(null),
});

type GuestMerchantResponse = z.infer<typeof guestMerchantResponseSchema>;
type GuestSessionResponse = z.infer<typeof guestSessionResponseSchema>;
type GuestPickupRequest = z.infer<typeof guestPickupRequestSchema>;
type GuestAlimtalkRequest = z.infer<typeof guestAlimtalkRequestSchema>;
type GuestAlimtalk = z.infer<typeof guestAlimtalkSchema>;

export {
  PHONE_NUMBER_PATTERN,
  PLATE_NUMBER_PATTERN,
  guestAlimtalkRequestSchema,
  guestAlimtalkSchema,
  guestMerchantIdSchema,
  guestMerchantResponseSchema,
  guestPickupRequestSchema,
  guestSessionRequestSchema,
  guestSessionResponseSchema,
  normalizePhoneNumber,
  normalizePlateNumber,
};
export type {
  GuestAlimtalk,
  GuestAlimtalkRequest,
  GuestMerchantResponse,
  GuestPickupRequest,
  GuestSessionResponse,
};
