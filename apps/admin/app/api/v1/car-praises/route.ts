import { carPraiseBodySchema } from "@/libs/carPraise/contracts";
import { createCarPraise } from "@/server/carPraise/carPraises";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const body = carPraiseBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "문구와 대상 차를 확인해 주세요.", 400);
    const result = await createCarPraise(body.data);
    if (!result.ok) return apiError(result.reason, "대상 브랜드 · 모델을 찾을 수 없습니다.", 400);
    return privateJson({ id: result.id }, { status: 201 });
  } catch (error) {
    logError("Failed to create car praise", error);
    return apiError("CAR_PRAISE_SAVE_FAILED", "문구를 저장하지 못했습니다.", 500);
  }
}
