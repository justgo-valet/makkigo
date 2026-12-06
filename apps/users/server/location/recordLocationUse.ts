import "server-only";
import { prisma } from "database";

import { NEARBY_MERCHANTS_LOCATION_TERMS_VERSION } from "@/libs/consent/contracts/consents";
import { hasAgreedToConsent } from "@/server/consent/hasRequiredConsents";

import type {
  RecordLocationUseErrorCode,
  RecordLocationUseRequest,
} from "@/libs/location/contracts/locationUse";

type RecordLocationUseResult = { ok: true } | { ok: false; reason: RecordLocationUseErrorCode };

/**
 * 위치정보법 제16조 제2항의 이용 사실 확인자료. 좌표 없이 누가 · 언제 · 무엇에 썼는지만 남긴다.
 * 주변 업체 찾기 목적이 들어간 위치기반서비스 이용약관에 동의하지 않은 회원은 위치를 쓸 수 없으므로 기록하지 않고 거절한다.
 */
const recordLocationUse = async (
  userId: number,
  { purpose }: RecordLocationUseRequest,
): Promise<RecordLocationUseResult> => {
  const agreed = await hasAgreedToConsent(
    userId,
    "LOCATION_BASED_SERVICE",
    NEARBY_MERCHANTS_LOCATION_TERMS_VERSION,
  );
  if (!agreed) {
    return { ok: false, reason: "LOCATION_CONSENT_REQUIRED" };
  }

  await prisma.locationUseLog.create({ data: { userId, purpose } });

  return { ok: true };
};

export { recordLocationUse };
