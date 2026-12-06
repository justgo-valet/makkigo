import { NextResponse } from "next/server";

import { updateStaffPhoneBodySchema } from "@/libs/staff/contracts/phone";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { updateStaffPhone } from "@/server/staff/updateStaffPhone";

import type { NextRequest } from "next/server";

export async function PATCH(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("UNAUTHORIZED", "로그인이 필요합니다.", 401);

    const body = updateStaffPhoneBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "010으로 시작하는 휴대폰 번호 11자리를 입력해 주세요.", 400);

    if (!(await updateStaffPhone(staffId, body.data.phoneNumber))) {
      return apiError("UNAUTHORIZED", "로그인이 필요합니다.", 401);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to update staff phone number", error);
    return apiError("INTERNAL_SERVER_ERROR", "휴대폰 번호를 바꾸지 못했습니다.", 500);
  }
}
