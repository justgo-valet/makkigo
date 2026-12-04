import "server-only";

import { randomUUID } from "node:crypto";

import {
  MAX_BOOTH_PHOTOS,
  addMerchantBoothPhoto,
  deleteMerchantBoothPhoto,
  prisma,
  reorderMerchantBoothPhotos,
} from "database";

import { copyUpload, createUploadPost, deleteObject, inspectUpload } from "./s3MerchantPhotoStorage";

import type { MerchantPhotoMimeType } from "@/libs/merchant/contracts";

const extensions: Record<MerchantPhotoMimeType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const contentTypes: Record<string, MerchantPhotoMimeType> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const stagingPrefix = (merchantId: number) => `booths/staging/merchants/${merchantId}/`;

const logStorageError = (message: string) => (error: unknown) => {
  console.error(message, { errorName: error instanceof Error ? error.name : "UnknownError" });
};

const countPhotos = async (merchantId: number) => {
  const merchant = await prisma.merchant.findFirst({
    where: { id: merchantId, deletedAt: null },
    select: { booth: { select: { _count: { select: { photos: true } } } } },
  });
  return merchant ? (merchant.booth?._count.photos ?? 0) : null;
};

const presignBoothPhoto = async (merchantId: number, contentType: MerchantPhotoMimeType) => {
  const count = await countPhotos(merchantId);
  if (count === null) return { kind: "MERCHANT_NOT_FOUND" as const };
  if (count >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };
  const key = `${stagingPrefix(merchantId)}${randomUUID()}.${extensions[contentType]}`;
  return { kind: "READY" as const, key, upload: await createUploadPost(key, contentType) };
};

const completeBoothPhoto = async (merchantId: number, stagingKey: string) => {
  if (!stagingKey.startsWith(stagingPrefix(merchantId))) return { kind: "INVALID_UPLOAD" as const };
  const count = await countPhotos(merchantId);
  if (count === null) return { kind: "MERCHANT_NOT_FOUND" as const };
  if (count >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };

  const file = stagingKey.slice(stagingPrefix(merchantId).length);
  const contentType = contentTypes[file.split(".")[1] ?? ""];
  if (!contentType) return { kind: "INVALID_UPLOAD" as const };
  const sourceETag = await inspectUpload(stagingKey, contentType);
  if (!sourceETag) return { kind: "INVALID_UPLOAD" as const };

  const path = `booths/final/merchants/${merchantId}/${file}`;
  await copyUpload({ sourceKey: stagingKey, destinationKey: path, sourceETag, contentType });
  const result = await prisma.$transaction((tx) => addMerchantBoothPhoto(tx, merchantId, path));
  if (result.kind !== "COMPLETE") {
    await deleteObject(path).catch(logStorageError("Failed to delete rejected booth photo"));
    return result;
  }
  await deleteObject(stagingKey).catch(logStorageError("Failed to delete booth staging photo"));
  return result;
};

const deleteBoothPhoto = async (merchantId: number, photoId: number) => {
  const photo = await prisma.$transaction((tx) => deleteMerchantBoothPhoto(tx, merchantId, photoId));
  if (!photo) return false;
  if (photo.path.startsWith("booths/")) {
    await deleteObject(photo.path).catch(logStorageError("Failed to delete booth photo"));
  }
  return true;
};

const reorderBoothPhotos = (merchantId: number, photoIds: number[]) =>
  prisma.$transaction((tx) => reorderMerchantBoothPhotos(tx, merchantId, photoIds));

export { completeBoothPhoto, deleteBoothPhoto, presignBoothPhoto, reorderBoothPhotos };
