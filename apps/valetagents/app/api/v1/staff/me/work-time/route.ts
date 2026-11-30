import { workTimeBodySchema } from "@/libs/staff/contracts/settings";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { updateWorkTime } from "@/server/staff/staffSettings";

import type { NextRequest } from "next/server";

export async function PUT(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const body = workTimeBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return apiError("INVALID_WORK_TIME", "출근 시간과 퇴근 시간을 다르게 골라 주세요.", 400);
    }

    if (!(await updateWorkTime(staffId, body.data))) {
      return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);
    }
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to update work time", error);
    return apiError("INTERNAL_ERROR", "근무 시간을 바꾸지 못했습니다.", 500);
  }
}
