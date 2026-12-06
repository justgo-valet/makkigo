import { NextResponse } from "next/server";

import { luckyEventBodySchema } from "@/libs/luckyEvent/contracts";
import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { luckyApiError } from "@/server/luckyEvent/luckyApiError";
import { deleteLuckyEvent, updateLuckyEvent } from "@/server/luckyEvent/luckyEvents";

import type { NextRequest } from "next/server";

type Context = { params: Promise<{ eventId: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const eventId = parseId((await params).eventId);
    if (!eventId) return luckyApiError("NOT_FOUND");
    const body = luckyEventBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", body.error.issues[0]?.message ?? "이벤트 정보를 확인해 주세요.", 400);
    const result = await updateLuckyEvent(eventId, body.data);
    if (!result.ok) return luckyApiError(result.reason);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to update lucky event", error);
    return apiError("LUCKY_EVENT_SAVE_FAILED", "이벤트를 저장하지 못했습니다.", 500);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const eventId = parseId((await params).eventId);
    if (!eventId) return luckyApiError("NOT_FOUND");
    const result = await deleteLuckyEvent(eventId);
    if (!result.ok) return luckyApiError(result.reason);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to delete lucky event", error);
    return apiError("LUCKY_EVENT_DELETE_FAILED", "이벤트를 지우지 못했습니다.", 500);
  }
}
