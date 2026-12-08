import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  listMapMerchants: vi.fn(),
}));

vi.mock("@/server/auth/getCurrentUserId", () => ({ getCurrentUserId: mocks.getCurrentUserId }));
vi.mock("@/server/merchant/listMapMerchants", () => ({
  listMapMerchants: mocks.listMapMerchants,
}));

import { NextRequest } from "next/server";

import { mapMerchantsResponseSchema } from "@/libs/merchant/contracts/merchantMap";

import { GET } from "./route";

const callGet = () => GET(new NextRequest("http://users:3001/api/v1/merchants/map"));

const payload = {
  merchants: [
    {
      id: 1,
      name: "청담 한우 다이닝",
      address: "서울 강남구 도산대로 1",
      addressDetail: null,
      latitude: 37.52,
      longitude: 127.04,
      photoUrl: null,
      feeRange: {
        baseMinutes: { min: 60, max: 60 },
        baseFee: { min: 3000, max: 3000 },
        extraUnitMinutes: { min: 30, max: 30 },
        extraUnitFee: { min: 1000, max: 1000 },
      },
    },
  ],
};

describe("GET /api/v1/merchants/map", () => {
  afterEach(() => vi.clearAllMocks());

  it("로그인하지 않았으면 401", async () => {
    mocks.getCurrentUserId.mockResolvedValue(null);

    expect((await callGet()).status).toBe(401);
    expect(mocks.listMapMerchants).not.toHaveBeenCalled();
  });

  it("지도용 스토어 목록을 계약 형식대로 돌려준다", async () => {
    mocks.getCurrentUserId.mockResolvedValue(7);
    mocks.listMapMerchants.mockResolvedValue(payload);

    const response = await callGet();
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(mapMerchantsResponseSchema.parse(body)).toEqual(payload);
  });

  it("목록을 못 읽으면 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.getCurrentUserId.mockResolvedValue(7);
    mocks.listMapMerchants.mockRejectedValue(new Error("db down"));

    expect((await callGet()).status).toBe(500);
  });
});
