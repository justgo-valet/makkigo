import { describe, expect, it } from "vitest";

import { getBoothLocationMerchantId, hasBoothPhotos } from "@/features/home/boothLocation";
import { getBeforeSessionSnapshot } from "@/features/home/homeSnapshot";

import type { HomeStatus } from "@/features/home/homeSnapshot";
import type { MerchantDetail } from "@/libs/merchant/contracts/merchantDetail";

const snapshot = (status: HomeStatus, merchantId: number | null = 3) => ({
  ...getBeforeSessionSnapshot("스토어"),
  status,
  merchantId,
});

const merchant = (booth: MerchantDetail["booth"]): MerchantDetail => ({
  id: 3,
  name: "스토어",
  address: "서울",
  addressDetail: null,
  latitude: null,
  longitude: null,
  photoUrls: [],
  available: true,
  booth,
});

const feeRange = {
  baseMinutes: { min: 60, max: 60 },
  baseFee: { min: 5000, max: 5000 },
  extraUnitMinutes: { min: 10, max: 10 },
  extraUnitFee: { min: 1000, max: 1000 },
};

describe("getBoothLocationMerchantId", () => {
  it("도착 예정일 때만 세션의 스토어를 고른다", () => {
    expect(getBoothLocationMerchantId(snapshot("ARRIVAL_SCHEDULED"))).toBe(3);
  });

  it("도착 알림 전 · 차를 맡긴 뒤 · 스토어 없는 세션은 고르지 않는다", () => {
    const statuses: HomeStatus[] = [
      "NONE",
      "MERCHANT_SELECTED",
      "PARKED",
      "EXIT_REQUESTED",
      "EXIT_PREPARING",
    ];
    for (const status of statuses) expect(getBoothLocationMerchantId(snapshot(status))).toBeNull();
    expect(getBoothLocationMerchantId(snapshot("ARRIVAL_SCHEDULED", null))).toBeNull();
  });
});

describe("hasBoothPhotos", () => {
  it("스토어 부스에 사진이 있어야 보여 준다", () => {
    expect(hasBoothPhotos(merchant({ photoUrls: ["https://img/0.jpg"], feeRange }))).toBe(true);
    expect(hasBoothPhotos(merchant({ photoUrls: [], feeRange }))).toBe(false);
    expect(hasBoothPhotos(merchant(null))).toBe(false);
    expect(hasBoothPhotos(null)).toBe(false);
  });
});
