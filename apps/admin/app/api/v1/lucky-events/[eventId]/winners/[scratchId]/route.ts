import { NextResponse } from "next/server";

import { luckyDeliveryBodySchema } from "@/libs/luckyEvent/contracts";
import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { luckyApiError } from "@/server/luckyEvent/luckyApiError";
import { updateLuckyDelivery } from "@/server/luckyEvent/luckyWinners";

import type { NextRequest } from "next/server";

type Context = { params: Promise<{ eventId: string; scratchId: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const raw = await params;
    const eventId = parseId(raw.eventId);
    const scratchId = parseId(raw.scratchId);
    if (!eventId || !scratchId) return luckyApiError("NOT_FOUND", "당첨 기록을 찾을 수 없습니다.");
    const body = luckyDeliveryBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", body.error.issues[0]?.message ?? "지급 상태를 확인해 주세요.", 400);
    const result = await updateLuckyDelivery(eventId, scratchId, access.adminId, body.data);
    if (!result.ok) return luckyApiError(result.reason, "당첨 기록을 찾을 수 없습니다.");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to update lucky delivery", error);
    return apiError("LUCKY_DELIVERY_SAVE_FAILED", "지급 상태를 저장하지 못했습니다.", 500);
  }
}
