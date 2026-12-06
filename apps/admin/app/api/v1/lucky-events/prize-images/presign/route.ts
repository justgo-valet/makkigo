import { merchantPhotoPresignBodySchema } from "@/libs/merchant/contracts";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { logError } from "@/server/common/logError";
import { requireAdminRequest } from "@/server/common/requireAdminRequest";
import { presignLuckyPrizeImage } from "@/server/luckyEvent/luckyPrizeImages";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const access = await requireAdminRequest(request);
    if ("error" in access) return access.error;
    const body = merchantPhotoPresignBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "JPEG, PNG, WebP 이미지를 5MB 이하로 올려 주세요.", 400);
    return privateJson(await presignLuckyPrizeImage(body.data.contentType), { status: 201 });
  } catch (error) {
    logError("Failed to presign lucky prize image", error);
    return apiError("UPLOAD_SIGNING_FAILED", "사진 업로드를 준비하지 못했습니다.", 503);
  }
}
