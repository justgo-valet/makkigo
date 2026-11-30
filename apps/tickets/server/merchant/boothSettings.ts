import "server-only";

import { randomUUID } from "node:crypto";

import { ensureMerchantBooth, prisma, saveMerchantFeePolicy } from "database";

import { MAX_BOOTH_PHOTOS } from "@/libs/merchant/contracts";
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
  const result = await prisma.$transaction(async (tx) => {
    if ((await lockMerchant(tx, merchantId)).length === 0) return { kind: "MERCHANT_NOT_FOUND" as const };
    const boothId = await ensureMerchantBooth(tx, merchantId);
    const existing = await tx.boothPhoto.findFirst({ where: { boothId, path }, select: { id: true } });
    if (existing) return { kind: "COMPLETE" as const, id: existing.id };
    const photos = await tx.boothPhoto.aggregate({ where: { boothId }, _count: true, _max: { sortOrder: true } });
    if (photos._count >= MAX_BOOTH_PHOTOS) return { kind: "TOO_MANY_PHOTOS" as const };
    const photo = await tx.boothPhoto.create({
      data: { boothId, path, sortOrder: (photos._max.sortOrder ?? -1) + 1 },
      select: { id: true },
    });
    return { kind: "COMPLETE" as const, id: photo.id };
  });
  if (result.kind !== "COMPLETE") {
    await deleteUpload(path).catch(logStorageError("Failed to delete rejected booth photo"));
    return result;
  }
  await deleteUpload(upload.key).catch(logStorageError("Failed to delete booth staging photo"));
  return result;
};

const deleteBoothPhoto = async (merchantId: number, photoId: number) => {
  const where = { id: photoId, booth: { merchantId } };
  const photo = await prisma.boothPhoto.findFirst({ where, select: { path: true } });
  if (!photo) return false;
  const { count } = await prisma.boothPhoto.deleteMany({ where });
  if (count === 0) return false;
  if (photo.path.startsWith("booths/")) {
    await deleteUpload(photo.path).catch(logStorageError("Failed to delete booth photo"));
  }
  return true;
};

const reorderBoothPhotos = (merchantId: number, photoIds: number[]) =>
  prisma.$transaction(async (tx) => {
    const photos = await tx.boothPhoto.findMany({ where: { booth: { merchantId } }, select: { id: true } });
    const current = new Set(photos.map(({ id }) => id));
    if (photoIds.length !== current.size || new Set(photoIds).size !== photoIds.length) return false;
    if (!photoIds.every((id) => current.has(id))) return false;
    for (const [sortOrder, id] of photoIds.entries()) {
      await tx.boothPhoto.update({ where: { id }, data: { sortOrder } });
    }
    return true;
  });

export { completeBoothPhoto, deleteBoothPhoto, presignBoothPhoto, reorderBoothPhotos, saveFeePolicy };
