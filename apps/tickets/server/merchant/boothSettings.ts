import "server-only";

import { randomUUID } from "node:crypto";

import {
  MAX_BOOTH_PHOTOS,
  addMerchantBoothPhoto,
  blockMerchantAgent,
  deleteMerchantBoothPhoto,
  prisma,
  reorderMerchantBoothPhotos,
  saveMerchantFeePolicy,
} from "database";

import { copyUpload, createUploadPost, deleteUpload, inspectUpload } from "@/server/ticket/s3ImageStorage";

import type { Prisma } from "database";
import type { FeePolicy } from "@/libs/merchant/contracts";
import type { TicketImageMimeType } from "@/libs/ticket/contracts";

const extensions: Record<TicketImageMimeType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const contentTypes: Record<string, TicketImageMimeType> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const stagingPrefix = (merchantId: number) => `booths/staging/merchants/${merchantId}/`;

const logStorageError = (message: string) => (error: unknown) => {
  console.error(message, { errorName: error instanceof Error ? error.name : "UnknownError" });
};

const lockMerchant = (tx: Prisma.TransactionClient, merchantId: number) =>
  tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM merchants WHERE id = ${merchantId} AND deleted_at IS NULL FOR UPDATE`;

const saveFeePolicy = (merchantId: number, policy: FeePolicy) =>
  prisma.$transaction(async (tx) => {
    if ((await lockMerchant(tx, merchantId)).length === 0) return false;
    await saveMerchantFeePolicy(tx, merchantId, policy);
    return true;
  });

const countPhotos = (merchantId: number) => prisma.boothPhoto.count({ where: { booth: { merchantId } } });

const presignBoothPhoto = async (merchantId: number, contentType: TicketImageMimeType) => {
  if ((await countPhotos(merchantId)) >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };
  const key = `${stagingPrefix(merchantId)}${randomUUID()}.${extensions[contentType]}`;
  return { kind: "READY" as const, key, upload: await createUploadPost(key, contentType) };
};

const completeBoothPhoto = async (merchantId: number, upload: { key: string; size: number }) => {
  if (!upload.key.startsWith(stagingPrefix(merchantId))) return { kind: "INVALID_UPLOAD" as const };
  if ((await countPhotos(merchantId)) >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };

  const file = upload.key.slice(stagingPrefix(merchantId).length);
  const contentType = contentTypes[file.split(".")[1] ?? ""];
  if (!contentType) return { kind: "INVALID_UPLOAD" as const };
  const sourceETag = await inspectUpload(upload.key, { size: upload.size, contentType }).catch(() => null);
  if (!sourceETag) return { kind: "INVALID_UPLOAD" as const };

  const path = `booths/final/merchants/${merchantId}/${file}`;
  await copyUpload({ sourceKey: upload.key, destinationKey: path, sourceETag, contentType });
  const result = await prisma.$transaction((tx) => addMerchantBoothPhoto(tx, merchantId, path));
  if (result.kind !== "COMPLETE") {
    await deleteUpload(path).catch(logStorageError("Failed to delete rejected booth photo"));
    return result;
  }
  await deleteUpload(upload.key).catch(logStorageError("Failed to delete booth staging photo"));
  return result;
};

const deleteBoothPhoto = async (merchantId: number, photoId: number) => {
  const photo = await prisma.$transaction((tx) => deleteMerchantBoothPhoto(tx, merchantId, photoId));
  if (!photo) return false;
  if (photo.path.startsWith("booths/")) {
    await deleteUpload(photo.path).catch(logStorageError("Failed to delete booth photo"));
  }
  return true;
};

const reorderBoothPhotos = (merchantId: number, photoIds: number[]) =>
  prisma.$transaction((tx) => reorderMerchantBoothPhotos(tx, merchantId, photoIds));

const removeMerchantAgent = (merchantId: number, staffId: number) =>
  prisma.$transaction((tx) => blockMerchantAgent(tx, merchantId, staffId));

export {
  completeBoothPhoto,
  deleteBoothPhoto,
  presignBoothPhoto,
  removeMerchantAgent,
  reorderBoothPhotos,
  saveFeePolicy,
};
