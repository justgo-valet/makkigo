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
    if (result === "NOT_FOUND") return apiError("AGENT_NOT_FOUND", "등록된 기사를 찾을 수 없습니다.", 404);
    return NextResponse.json({ ok: true, warning: result.warning });
  } catch (error) {
    logError("Failed to remove merchant agent", error);
    return apiError("AGENT_REMOVE_FAILED", "등록을 해제하지 못했습니다.", 500);
  }
}
