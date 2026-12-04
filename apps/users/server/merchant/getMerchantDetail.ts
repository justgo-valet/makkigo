import "server-only";
import { prisma, usableMerchantWhere } from "database";

import { toImageUrl } from "@/server/common/imageUrl";

import type { MerchantDetail } from "@/libs/merchant/contracts/merchantDetail";

const photoOrder = [{ sortOrder: "asc" as const }, { id: "asc" as const }];

const getMerchantDetail = async (merchantId: number): Promise<MerchantDetail | null> => {
  const now = new Date();
  const [merchant, usableCount] = await Promise.all([
    prisma.merchant.findFirst({
      where: { id: merchantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        address: true,
        addressDetail: true,
        latitude: true,
        longitude: true,
        photos: { select: { path: true }, orderBy: photoOrder },
        booth: {
          select: {
            photos: { select: { path: true }, orderBy: photoOrder },
            feePolicies: {
              where: { effectiveFrom: { lte: now } },
              select: {
                baseMinutes: true,
                baseFee: true,
                extraUnitMinutes: true,
                extraUnitFee: true,
              },
              orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
              take: 1,
            },
          },
        },
      },
    }),
    prisma.merchant.count({ where: { id: merchantId, ...usableMerchantWhere } }),
  ]);

  if (!merchant) return null;

  const photoUrls = merchant.booth?.photos.map((photo) => toImageUrl(photo.path)) ?? [];
  const feePolicy = merchant.booth?.feePolicies[0] ?? null;

  return {
    id: merchant.id,
    name: merchant.name,
    address: merchant.address,
    addressDetail: merchant.addressDetail,
    latitude: merchant.latitude,
    longitude: merchant.longitude,
    photoUrls: merchant.photos.map((photo) => toImageUrl(photo.path)),
    available: usableCount > 0,
    booth: photoUrls.length > 0 || feePolicy ? { photoUrls, feePolicy } : null,
  };
};

export { getMerchantDetail };
