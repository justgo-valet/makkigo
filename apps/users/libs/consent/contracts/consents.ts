import { z } from "zod";

const CONSENT_TYPES = [
  "AGE_14_OR_OVER",
  "TERMS_OF_SERVICE",
  "PRIVACY_COLLECTION",
  "PRIVACY_THIRD_PARTY",
  "LOCATION_BASED_SERVICE",
  "PLATE_OWNER_RESPONSIBILITY",
] as const;

const REQUIRED_CONSENT_TYPES = [
  "AGE_14_OR_OVER",
  "TERMS_OF_SERVICE",
  "PRIVACY_COLLECTION",
  "PRIVACY_THIRD_PARTY",
] as const satisfies readonly (typeof CONSENT_TYPES)[number][];

/**
 * 업체 찾기 지도에서 내 위치를 쓰려면 이 시행일 이후의 위치기반서비스 이용약관에 동의해야 한다.
 * 이 약관부터 "주변 발렛 업체 찾기" 목적이 들어갔고, 그 전 약관에 동의한 회원은 지도에서 다시 묻는다.
 * 약관 버전은 시행일(YYYY-MM-DD)이라 글자 순서로 비교한다.
 */
const NEARBY_MERCHANTS_LOCATION_TERMS_VERSION = "2026-12-06";

const PLATE_OWNER_NOTICE_VERSION = "2026-12-11";

const consentTypeSchema = z.enum(CONSENT_TYPES);

const isRequiredConsent = (type: ConsentType) =>
  (REQUIRED_CONSENT_TYPES as readonly ConsentType[]).includes(type);

const recordConsentsRequestSchema = z.object({
  documentVersion: z.string().trim().min(1).max(20),
  consents: z
    .array(z.object({ type: consentTypeSchema, agreed: z.boolean() }))
    .min(1)
    .refine((consents) => new Set(consents.map(({ type }) => type)).size === consents.length),
});

type ConsentType = z.infer<typeof consentTypeSchema>;
type RecordConsentsRequest = z.infer<typeof recordConsentsRequestSchema>;

export {
  CONSENT_TYPES,
  NEARBY_MERCHANTS_LOCATION_TERMS_VERSION,
  PLATE_OWNER_NOTICE_VERSION,
  REQUIRED_CONSENT_TYPES,
  isRequiredConsent,
  recordConsentsRequestSchema,
};
export type { ConsentType, RecordConsentsRequest };
