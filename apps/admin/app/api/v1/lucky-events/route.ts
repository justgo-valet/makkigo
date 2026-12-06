import { luckyEventCreateBodySchema } from "@/libs/luckyEvent/contracts";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { luckyApiError } from "@/server/luckyEvent/luckyApiError";
import { createLuckyEvent } from "@/server/luckyEvent/luckyEvents";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const body = luckyEventCreateBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", body.error.issues[0]?.message ?? "이벤트 정보를 확인해 주세요.", 400);
    const result = await createLuckyEvent(access.adminId, body.data.event, body.data.prizes);
    if (!result.ok) return luckyApiError(result.reason);
    return privateJson({ id: result.id }, { status: 201 });
  } catch (error) {
    logError("Failed to create lucky event", error);
    return apiError("LUCKY_EVENT_SAVE_FAILED", "이벤트를 저장하지 못했습니다.", 500);
  }
}
