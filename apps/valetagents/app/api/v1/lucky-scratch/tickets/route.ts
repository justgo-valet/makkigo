import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { listLuckyTickets } from "@/server/luckyScratch/listLuckyTickets";

import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    return privateJson(await listLuckyTickets(staffId, requireImageBaseUrl()));
  } catch (error) {
    console.error("Failed to list lucky tickets", error);
    return apiError("INTERNAL_ERROR", "발렛 티켓을 불러오지 못했어요.", 500);
  }
}
