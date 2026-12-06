import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { listLuckyWins } from "@/server/luckyScratch/listLuckyWins";

import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const wins = await listLuckyWins(staffId, requireImageBaseUrl());
    if (!wins) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);
    return privateJson(wins);
  } catch (error) {
    console.error("Failed to list lucky wins", error);
    return apiError("INTERNAL_ERROR", "당첨 내역을 불러오지 못했어요.", 500);
  }
}
