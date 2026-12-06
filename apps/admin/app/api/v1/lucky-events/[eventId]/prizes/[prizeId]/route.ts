import { NextResponse } from "next/server";

import { luckyPrizeBodySchema } from "@/libs/luckyEvent/contracts";
import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { luckyApiError } from "@/server/luckyEvent/luckyApiError";
import { deleteLuckyPrize, updateLuckyPrize } from "@/server/luckyEvent/luckyEvents";

import type { NextRequest } from "next/server";

type Context = { params: Promise<{ eventId: string; prizeId: string }> };
const PRIZE_NOT_FOUND = "상품을 찾을 수 없습니다.";

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const ids = await params;
    const eventId = parseId(ids.eventId);
    const prizeId = parseId(ids.prizeId);
    if (!eventId || !prizeId) return luckyApiError("NOT_FOUND", PRIZE_NOT_FOUND);
    const body = luckyPrizeBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", body.error.issues[0]?.message ?? "상품 정보를 확인해 주세요.", 400);
    const result = await updateLuckyPrize(eventId, prizeId, body.data);
    if (!result.ok) return luckyApiError(result.reason, PRIZE_NOT_FOUND);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to update lucky prize", error);
    return apiError("LUCKY_PRIZE_SAVE_FAILED", "상품을 저장하지 못했습니다.", 500);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const ids = await params;
    const eventId = parseId(ids.eventId);
    const prizeId = parseId(ids.prizeId);
    if (!eventId || !prizeId) return luckyApiError("NOT_FOUND", PRIZE_NOT_FOUND);
    const result = await deleteLuckyPrize(eventId, prizeId);
    if (!result.ok) return luckyApiError(result.reason, PRIZE_NOT_FOUND);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to delete lucky prize", error);
    return apiError("LUCKY_PRIZE_DELETE_FAILED", "상품을 지우지 못했습니다.", 500);
  }
}
