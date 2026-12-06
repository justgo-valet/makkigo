import { luckyPrizeBodySchema } from "@/libs/luckyEvent/contracts";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { luckyApiError } from "@/server/luckyEvent/luckyApiError";
import { createLuckyPrize } from "@/server/luckyEvent/luckyEvents";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const eventId = parseId((await params).eventId);
    if (!eventId) return luckyApiError("NOT_FOUND");
    const body = luckyPrizeBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", body.error.issues[0]?.message ?? "상품 정보를 확인해 주세요.", 400);
    const result = await createLuckyPrize(eventId, body.data);
    if (!result.ok) return luckyApiError(result.reason);
    return privateJson({ id: result.id }, { status: 201 });
  } catch (error) {
    logError("Failed to create lucky prize", error);
    return apiError("LUCKY_PRIZE_SAVE_FAILED", "상품을 저장하지 못했습니다.", 500);
  }
}
