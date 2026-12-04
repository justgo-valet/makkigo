import { boothPhotoPresignBodySchema } from "@/libs/merchant/contracts";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { requireMerchantAdminRequest } from "@/server/common/requireMerchantAdminRequest";
import { presignBoothPhoto } from "@/server/merchant/boothSettings";

import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const access = await requireMerchantAdminRequest(request);
    if ("error" in access) return access.error;
    const body = boothPhotoPresignBodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError("INVALID_INPUT", "JPEG, PNG, WebP 이미지를 5MB 이하로 올려 주세요.", 400);
    const result = await presignBoothPhoto(access.merchantId, body.data.contentType);
    if (result.kind === "TOO_MANY_PHOTOS") return apiError("TOO_MANY_PHOTOS", "사진은 5장까지 올릴 수 있습니다.", 409);
    return privateJson({ key: result.key, upload: result.upload }, { status: 201 });
  } catch (error) {
    console.error("Failed to presign booth photo", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return apiError("UPLOAD_SIGNING_FAILED", "사진 업로드를 준비하지 못했습니다.", 503);
  }
}
