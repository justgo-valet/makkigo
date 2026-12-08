import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { leaveMerchant } from "@/server/merchant/leaveMerchant";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  MERCHANT_NOT_REGISTERED: { status: 404, message: "등록한 스토어가 아닙니다." },
  PARKED_SESSION_ACTIVE: { status: 409, message: "내가 주차한 차가 아직 출차되지 않았습니다." },
  LAST_AGENT_WITH_ACTIVE_SESSION: {
    status: 409,
    message: "이 스토어에 진행 중인 발렛이 있고 다른 기사가 없어 해제할 수 없습니다.",
  },
} as const;

const parseId = (value: string) => {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ merchantId: string }> },
) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const merchantId = parseId((await params).merchantId);
    if (!merchantId) return apiError("INVALID_REQUEST", "올바른 스토어 ID가 필요합니다.", 400);

    const result = await leaveMerchant(staffId, merchantId);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      return apiError(result.reason, error.message, error.status);
    }

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to leave merchant", error);
    return apiError("INTERNAL_ERROR", "스토어 등록을 해제하지 못했습니다.", 500);
  }
}
