import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { getCurrentLuckyEvent } from "@/server/luckyScratch/getCurrentLuckyEvent";

import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    return privateJson(await getCurrentLuckyEvent(staffId, requireImageBaseUrl()));
  } catch (error) {
    console.error("Failed to load current lucky event", error);
    return apiError("INTERNAL_ERROR", "이벤트 정보를 불러오지 못했어요.", 500);
  }
}
