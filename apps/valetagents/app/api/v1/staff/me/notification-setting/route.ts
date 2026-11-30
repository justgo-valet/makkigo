import { notificationSettingBodySchema } from "@/libs/staff/contracts/settings";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { setNotificationsEnabled } from "@/server/staff/staffSettings";

import type { NextRequest } from "next/server";

export async function PUT(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const body = notificationSettingBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "요청 본문이 올바르지 않습니다.", 400);

    if (!(await setNotificationsEnabled(staffId, body.data.enabled))) {
      return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);
    }
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to change notification setting", error);
    return apiError("INTERNAL_ERROR", "알림 설정을 바꾸지 못했습니다.", 500);
  }
}
