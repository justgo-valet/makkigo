import "server-only";
import { prisma, usableMerchantWhere } from "database";

import { toImageUrl } from "@/server/common/imageUrl";
import { agentFeePoliciesArgs, photoOrder, toFeeRange } from "@/server/merchant/merchantQueryParts";

import type { MapMerchant, MapMerchantsResponse } from "@/libs/merchant/contracts/merchantMap";

/**
 * 한 번에 내려주는 최대 수. 화면이 지도 범위 · 검색어로 직접 거르므로 전부 보내는 게 전제다.
 * 이 수에 닿으면 경고를 남기고, 그때는 지도 범위로 조회하는 방식으로 바꾼다.
 */
const MAP_MERCHANT_LIMIT = 2000;

/** 지도에 올릴 업체: 고를 수 있는 업체(등록 요원 1명 이상) 중 좌표가 있는 것 전부. */
const listMapMerchants = async (now = new Date()): Promise<MapMerchantsResponse> => {
  const rows = await prisma.merchant.findMany({
    where: { ...usableMerchantWhere, latitude: { not: null }, longitude: { not: null } },
    select: {
      id: true,
      name: true,
      address: true,
      addressDetail: true,
      latitude: true,
      longitude: true,
      photos: { select: { path: true }, orderBy: photoOrder, take: 1 },
      booth: { select: { agents: agentFeePoliciesArgs(now) } },
    },
    orderBy: { id: "asc" },
    take: MAP_MERCHANT_LIMIT,
  });

  if (rows.length >= MAP_MERCHANT_LIMIT) {
    console.warn("Map merchant list reached its limit", { limit: MAP_MERCHANT_LIMIT });
  }

  const merchants = rows.flatMap(({ latitude, longitude, photos, booth, ...merchant }) => {
    if (latitude === null || longitude === null) return [];

    const photo = photos[0];
    const item: MapMerchant = {
      ...merchant,
      latitude,
      longitude,
      photoUrl: photo ? toImageUrl(photo.path) : null,
      feeRange: toFeeRange(booth?.agents ?? []),
    };

    return [item];
  });

  return { merchants };
};

export { listMapMerchants, MAP_MERCHANT_LIMIT };
