import { REGISTER_RADIUS_METERS, registerMerchantBodySchema } from "@/libs/merchant/contracts/merchants";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, NO_STORE_HEADERS, privateJson } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { listMyMerchants } from "@/server/merchant/myMerchants";
import { registerMerchant } from "@/server/merchant/registerMerchant";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  AUTH_REQUIRED: { status: 401, message: "로그인이 필요합니다." },
  VALET_AGENT_REQUIRED: { status: 403, message: "발렛 기사만 스토어에 등록할 수 있습니다." },
  LOCATION_CONSENT_REQUIRED: { status: 403, message: "위치기반서비스 이용약관에 동의해 주세요." },
  MERCHANT_NOT_FOUND: { status: 404, message: "스토어를 찾을 수 없습니다." },
  MERCHANT_LOCATION_MISSING: {
    status: 409,
    message: "스토어 위치가 아직 확인되지 않아 등록할 수 없습니다. 잠시 후 다시 시도하고, 계속되면 고객센터에 문의해 주세요.",
  },
  TOO_FAR: { status: 403, message: `스토어에서 ${REGISTER_RADIUS_METERS}m 안에서만 등록할 수 있습니다.` },
  TICKET_DESIGN_REQUIRED: {
    status: 409,
    message: "티켓 디자인이 아직 없는 스토어입니다. 스토어에서 티켓 디자인을 만든 뒤 등록해 주세요.",
  },
  BANK_ACCOUNT_REQUIRED: { status: 400, message: "입금 계좌를 입력해 주세요." },
  FEE_POLICY_REQUIRED: { status: 400, message: "발렛 요금을 입력해 주세요." },
  NAME_REQUIRED: { status: 400, message: "이름을 입력해 주세요." },
  WORK_TIME_REQUIRED: { status: 400, message: "근무 시간을 골라 주세요." },
  MERCHANT_BLOCKED: { status: 403, message: "이 스토어에는 등록할 수 없습니다." },
  ALREADY_REGISTERED: { status: 409, message: "이미 등록한 스토어입니다." },
} as const;

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    return privateJson({ items: await listMyMerchants(staffId) });
  } catch (error) {
    console.error("Failed to list my merchants", error);
    return apiError("INTERNAL_ERROR", "내 스토어를 불러오지 못했습니다.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const body = registerMerchantBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "입력한 내용을 확인해 주세요.", 400);

    const result = await registerMerchant(staffId, body.data);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      const distance = result.distanceMeters === undefined ? "" : ` (지금 약 ${result.distanceMeters}m)`;
      return apiError(result.reason, `${error.message}${distance}`, error.status);
    }

    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("Failed to register merchant", error);
    return apiError("INTERNAL_ERROR", "스토어에 등록하지 못했습니다.", 500);
  }
}
