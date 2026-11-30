import { NextResponse } from "next/server";

import { feePolicySchema } from "@/libs/merchant/contracts";
import { apiError } from "@/server/common/apiResponse";
import { requireMerchantAdminRequest } from "@/server/common/requireMerchantAdminRequest";
import { saveFeePolicy } from "@/server/merchant/boothSettings";

import type { NextRequest } from "next/server";

export async function PUT(request: NextRequest) {
  try {
    const access = await requireMerchantAdminRequest(request);
    if ("error" in access) return access.error;
    const body = feePolicySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "요금표를 확인해 주세요.", 400);
    if (!(await saveFeePolicy(access.merchantId, body.data))) {
      return apiError("MERCHANT_NOT_FOUND", "업체를 찾을 수 없습니다.", 404);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to save fee policy", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return apiError("FEE_POLICY_SAVE_FAILED", "요금표를 저장하지 못했습니다.", 500);
  }
}
