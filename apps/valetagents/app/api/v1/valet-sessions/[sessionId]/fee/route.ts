import { valetFeeUpdateSchema } from "@/libs/valet/contracts/fee";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { updateCompletedFee } from "@/server/valet/updateCompletedFee";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  SESSION_NOT_FOUND: { status: 404, message: "출차 완료된 차량을 찾을 수 없습니다." },
} as const;

const parseId = (value: string) => {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const sessionId = parseId((await params).sessionId);
    if (!sessionId) return apiError("INVALID_REQUEST", "올바른 차량 ID가 필요합니다.", 400);

    const body = valetFeeUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "금액을 확인해 주세요.", 400);

    const result = await updateCompletedFee(staffId, sessionId, body.data.fee);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      return apiError(result.reason, error.message, error.status);
    }

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to update valet fee", error);
    return apiError("INTERNAL_ERROR", "금액을 저장하지 못했습니다.", 500);
  }
}
