import { NextResponse } from "next/server";

import { apiError } from "@/server/common/apiResponse";
import { requireMerchantAdminRequest } from "@/server/common/requireMerchantAdminRequest";
import { deleteBoothPhoto } from "@/server/merchant/boothSettings";

import type { NextRequest } from "next/server";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ photoId: string }> }) {
  try {
    const access = await requireMerchantAdminRequest(request);
    if ("error" in access) return access.error;
    const photoId = Number((await params).photoId);
    if (!Number.isSafeInteger(photoId) || photoId <= 0 || !(await deleteBoothPhoto(access.merchantId, photoId))) {
      return apiError("PHOTO_NOT_FOUND", "사진을 찾을 수 없습니다.", 404);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to delete booth photo", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return apiError("PHOTO_DELETE_FAILED", "사진을 삭제하지 못했습니다.", 500);
  }
}
