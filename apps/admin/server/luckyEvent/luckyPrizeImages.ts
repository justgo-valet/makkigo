import "server-only";

import { randomUUID } from "node:crypto";

import { copyUpload, createUploadPost, deleteObject, inspectUpload } from "@/server/merchant/s3MerchantPhotoStorage";

import type { MerchantPhotoMimeType } from "@/libs/merchant/contracts";

// 상품 사진은 업체 사진과 같은 버킷 · 같은 방식(staging 에 올림 → 검사 · 복사)을 쓴다.
// staging 은 1일 수명 주기 규칙이 걸린 merchants/staging/, 최종 위치는 EC2 역할 · CloudFront 가
// 이미 허용하는 merchants/final/ 아래(lucky/{eventId}/)에 둬 인프라 변경 없이 쓴다.
const STAGING_PATTERN = /^merchants\/staging\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const extensions: Record<MerchantPhotoMimeType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const contentTypes: Record<string, MerchantPhotoMimeType> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const presignLuckyPrizeImage = async (contentType: MerchantPhotoMimeType) => {
  const key = `merchants/staging/${randomUUID()}.${extensions[contentType]}`;
  return { key, upload: await createUploadPost(key, contentType) };
};

// 검사를 통과하면 최종 위치(lucky/{folder}/)로 복사해 그 경로를 돌려준다. 잘못된 업로드면 null
// folder 는 보통 이벤트 id, 이벤트를 상품과 함께 만들 때는 아직 id 가 없어 임의 문자열
const finalizeLuckyPrizeImage = async (folder: number | string, stagingKey: string) => {
  const match = STAGING_PATTERN.exec(stagingKey);
  const contentType = match ? contentTypes[match[1] ?? ""] : undefined;
  if (!contentType) return null;
  const sourceETag = await inspectUpload(stagingKey, contentType);
  if (!sourceETag) return null;
  const path = `merchants/final/lucky/${folder}/${stagingKey.slice("merchants/staging/".length)}`;
  await copyUpload({ sourceKey: stagingKey, destinationKey: path, sourceETag, contentType });
  await deleteObject(stagingKey).catch(() => undefined);
  return path;
};

const deleteLuckyPrizeImage = (path: string) =>
  path.startsWith("merchants/final/lucky/")
    ? deleteObject(path).catch((error: unknown) => {
        console.error("Failed to delete lucky prize image", { errorName: error instanceof Error ? error.name : "UnknownError" });
      })
    : Promise.resolve();

export { deleteLuckyPrizeImage, finalizeLuckyPrizeImage, presignLuckyPrizeImage };
