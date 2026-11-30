import { NextResponse } from "next/server";

import { feePolicySchema } from "@/libs/merchant/contracts";
import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { saveFeePolicy } from "@/server/merchant/merchants";

import type { NextRequest } from "next/server";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ merchantId: string }> }) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const merchantId = parseId((await params).merchantId);
    if (!merchantId) return apiError("MERCHANT_NOT_FOUND", "업체를 찾을 수 없습니다.", 404);
    const body = feePolicySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "요금표를 확인해 주세요.", 400);
    if (!(await saveFeePolicy(merchantId, body.data))) {
      return apiError("MERCHANT_NOT_FOUND", "업체를 찾을 수 없습니다.", 404);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to save merchant fee policy", error);
    return apiError("FEE_POLICY_SAVE_FAILED", "요금표를 저장하지 못했습니다.", 500);
  }
}
