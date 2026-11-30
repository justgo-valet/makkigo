import { after } from "next/server";

import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { completePickup } from "@/server/valet/completePickup";
import { notifyPickupCompleted } from "@/server/valet/notifyPickupCompleted";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  SESSION_NOT_FOUND: { status: 404, message: "차량을 찾을 수 없습니다." },
  NOT_COMPLETABLE: { status: 409, message: "이미 출차 완료했거나 아직 주차하지 않은 차량입니다." },
} as const;

const parseId = (value: string) => {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const sessionId = parseId((await params).sessionId);
    if (!sessionId) return apiError("INVALID_REQUEST", "올바른 차량 ID가 필요합니다.", 400);

    const result = await completePickup(staffId, sessionId);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      return apiError(result.reason, error.message, error.status);
    }

    const { notice } = result;
    if (notice) after(() => notifyPickupCompleted(notice));

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to complete pickup", error);
    return apiError("INTERNAL_ERROR", "출차 완료로 처리하지 못했습니다.", 500);
  }
}
