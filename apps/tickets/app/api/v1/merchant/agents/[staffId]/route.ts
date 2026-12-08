import { NextResponse } from "next/server";

import { apiError } from "@/server/common/apiResponse";
import { requireMerchantAdminRequest } from "@/server/common/requireMerchantAdminRequest";
import { removeMerchantAgent } from "@/server/merchant/boothSettings";

import type { NextRequest } from "next/server";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ staffId: string }> }) {
  try {
    const access = await requireMerchantAdminRequest(request);
    if ("error" in access) return access.error;
    const staffId = Number((await params).staffId);
    const result =
      Number.isSafeInteger(staffId) && staffId > 0 ? await removeMerchantAgent(access.merchantId, staffId) : null;
    if (!result) return apiError("AGENT_NOT_FOUND", "등록된 기사를 찾을 수 없습니다.", 404);
    return NextResponse.json({ warning: result.warning });
  } catch (error) {
    console.error("Failed to remove merchant agent", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return apiError("AGENT_REMOVE_FAILED", "등록을 해제하지 못했습니다.", 500);
  }
}
