import { NextResponse } from "next/server";

import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { removeMerchantAgent } from "@/server/merchant/merchants";

import type { NextRequest } from "next/server";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ merchantId: string; staffId: string }> },
) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const { merchantId, staffId } = await params;
    const ids = [parseId(merchantId), parseId(staffId)] as const;
    const result = ids[0] && ids[1] ? await removeMerchantAgent(ids[0], ids[1]) : "NOT_FOUND";
    if (result === "NOT_FOUND") return apiError("AGENT_NOT_FOUND", "등록된 요원을 찾을 수 없습니다.", 404);
    if (result === "PARKED_SESSION_ACTIVE") {
      return apiError(result, "이 요원이 주차한 차가 아직 출차되지 않아 등록을 해제할 수 없습니다.", 409);
    }
    if (result === "LAST_AGENT_WITH_ACTIVE_SESSION") {
      return apiError(result, "이 업체의 마지막 요원이고 진행 중인 발렛 세션이 있어 등록을 해제할 수 없습니다.", 409);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to remove merchant agent", error);
    return apiError("AGENT_REMOVE_FAILED", "등록을 해제하지 못했습니다.", 500);
  }
}
