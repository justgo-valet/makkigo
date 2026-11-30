import { registerMerchantBodySchema } from "@/libs/merchant/contracts/merchants";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS, privateJson } from "@/server/common/apiResponse";
import { listMyMerchants } from "@/server/merchant/myMerchants";
import { registerMerchant } from "@/server/merchant/registerMerchant";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  AUTH_REQUIRED: { status: 401, message: "로그인이 필요합니다." },
  VALET_AGENT_REQUIRED: { status: 403, message: "발렛 요원만 업체에 등록할 수 있습니다." },
  MERCHANT_NOT_FOUND: { status: 404, message: "업체를 찾을 수 없습니다." },
  BANK_ACCOUNT_REQUIRED: { status: 400, message: "입금 계좌를 입력해 주세요." },
  MERCHANT_BLOCKED: { status: 403, message: "이 업체에는 등록할 수 없습니다." },
  ALREADY_REGISTERED: { status: 409, message: "이미 등록한 업체입니다." },
} as const;

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    return privateJson({ items: await listMyMerchants(staffId) });
  } catch (error) {
    console.error("Failed to list my merchants", error);
    return apiError("INTERNAL_ERROR", "내 업체를 불러오지 못했습니다.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const body = registerMerchantBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "입력한 내용을 확인해 주세요.", 400);

    const result = await registerMerchant(staffId, body.data);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      return apiError(result.reason, error.message, error.status);
    }

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to register merchant", error);
    return apiError("INTERNAL_ERROR", "업체에 등록하지 못했습니다.", 500);
  }
}
