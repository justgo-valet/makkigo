import { after } from "next/server";

import { addVehicleRequestSchema } from "@/libs/valet/contracts/add-vehicle";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { addParkedVehicle } from "@/server/valet/addParkedVehicle";
import { listValetSessions } from "@/server/valet/listValetSessions";
import { notifyParked } from "@/server/valet/notifyParked";

import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  MERCHANT_REQUIRED: { status: 400, message: "스토어를 골라 주세요." },
  MERCHANT_NOT_REGISTERED: { status: 403, message: "등록한 스토어가 아닙니다." },
  ACTIVE_SESSION_EXISTS: { status: 409, message: "이미 맡아 둔 차량 번호입니다." },
  PLATE_NUMBER_AMBIGUOUS: { status: 409, message: "뒷번호가 같은 차량이 있어요. 전체 차량 번호를 입력해 주세요." },
} as const;

export async function GET(request: NextRequest) {
  try {
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const imageBaseUrl = process.env.IMAGE_BASE_URL;
    if (!imageBaseUrl) throw new Error("IMAGE_BASE_URL is required");

    const sessions = await listValetSessions(staffId, imageBaseUrl);
    if (!sessions) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    return privateJson(sessions);
  } catch (error) {
    console.error("Failed to list valet sessions", error);
    return apiError("INTERNAL_ERROR", "차량 목록을 불러오지 못했습니다.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const body = addVehicleRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_REQUEST", "올바른 차량 번호를 입력해 주세요.", 400);

    const result = await addParkedVehicle(staffId, body.data.plateNumber, body.data.merchantId);
    if (!result.ok) {
      const error = ERROR_RESPONSES[result.reason];
      return apiError(result.reason, error.message, error.status);
    }

    const { notice } = result;
    if (notice) after(() => notifyParked(notice));

    return privateJson({ id: result.valetSessionId }, { status: 201 });
  } catch (error) {
    console.error("Failed to add parked vehicle", error);
    return apiError("INTERNAL_ERROR", "차량을 추가하지 못했습니다.", 500);
  }
}
