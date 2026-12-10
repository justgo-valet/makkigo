import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { recordStaffLocationConsent } from "@/server/consent/staffConsents";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    await recordStaffLocationConsent(staffId);

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to record staff location consent", error);
    return apiError("INTERNAL_ERROR", "위치기반서비스 동의를 저장하지 못했습니다.", 500);
  }
}
