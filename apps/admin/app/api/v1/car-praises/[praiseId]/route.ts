import { NextResponse } from "next/server";

import { carPraiseBodySchema } from "@/libs/carPraise/contracts";
import { deleteCarPraise, updateCarPraise } from "@/server/carPraise/carPraises";
import { apiError } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { parseId } from "@/server/common/parseId";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";

import type { NextRequest } from "next/server";

type Context = { params: Promise<{ praiseId: string }> };

const notFound = () => apiError("CAR_PRAISE_NOT_FOUND", "문구를 찾을 수 없습니다.", 404);

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const praiseId = parseId((await params).praiseId);
    if (!praiseId) return notFound();
    const body = carPraiseBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "문구와 대상 차를 확인해 주세요.", 400);
    const result = await updateCarPraise(praiseId, body.data);
    if (!result.ok) {
      return result.reason === "NOT_FOUND"
        ? notFound()
        : apiError(result.reason, "대상 브랜드 · 모델을 찾을 수 없습니다.", 400);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to update car praise", error);
    return apiError("CAR_PRAISE_SAVE_FAILED", "문구를 저장하지 못했습니다.", 500);
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const praiseId = parseId((await params).praiseId);
    if (!praiseId || !(await deleteCarPraise(praiseId))) return notFound();
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logError("Failed to delete car praise", error);
    return apiError("CAR_PRAISE_DELETE_FAILED", "문구를 삭제하지 못했습니다.", 500);
  }
}
