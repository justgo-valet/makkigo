import { apiClient } from "@/libs/common/api/apiClient";
import { mapMerchantsResponseSchema } from "@/libs/merchant/contracts/merchantMap";

import type { MapMerchantsResponse } from "@/libs/merchant/contracts/merchantMap";

/** 지도에 올릴 업체 전부. 지도 범위 · 내 위치는 보내지 않는다. */
const getMapMerchants = async (): Promise<MapMerchantsResponse> => {
  const response = await apiClient.get("merchants/map").json<unknown>();

  const parsedResponse = mapMerchantsResponseSchema.safeParse(response);
  if (!parsedResponse.success) {
    throw new Error("유효하지 않은 응답입니다.");
  }
  return parsedResponse.data;
};

export { getMapMerchants };
