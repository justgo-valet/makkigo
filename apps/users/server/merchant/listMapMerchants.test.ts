import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: { merchant: { findMany: vi.fn() } },
  usableMerchantWhere: { deletedAt: null, booth: { agents: { some: {} } } },
  activeAgentWhere: { blockedAt: null, staff: { deletedAt: null } },
}));

vi.mock("database", () => ({
  prisma: mocks.prisma,
  usableMerchantWhere: mocks.usableMerchantWhere,
  activeAgentWhere: mocks.activeAgentWhere,
}));

import { listMapMerchants, MAP_MERCHANT_LIMIT } from "./listMapMerchants";

const { usableMerchantWhere } = mocks;

const agent = (baseFee: number) => ({
  staff: { feePolicies: [{ baseMinutes: 60, baseFee, extraUnitMinutes: 30, extraUnitFee: 1000 }] },
});
const row = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  name: "청담 한우 다이닝",
  address: "서울 강남구 도산대로 1",
  addressDetail: "2층",
  latitude: 37.52,
  longitude: 127.04,
  photos: [{ path: "merchants/final/1/a.jpg" }],
  booth: { agents: [agent(3000), agent(5000), { staff: { feePolicies: [] } }] },
  ...overrides,
});

describe("listMapMerchants", () => {
  beforeEach(() => {
    vi.stubEnv("IMAGE_BASE_URL", "https://images.example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("고를 수 있고 좌표가 있는 스토어만 묻고, 대표 사진 · 요원 요금 범위를 붙인다", async () => {
    const now = new Date("2026-12-06T00:00:00Z");
    mocks.prisma.merchant.findMany.mockResolvedValue([row()]);

    await expect(listMapMerchants(now)).resolves.toEqual({
      merchants: [
        {
          id: 1,
          name: "청담 한우 다이닝",
          address: "서울 강남구 도산대로 1",
          addressDetail: "2층",
          latitude: 37.52,
          longitude: 127.04,
          photoUrl: "https://images.example.com/merchants/final/1/a.jpg",
          feeRange: {
            baseMinutes: { min: 60, max: 60 },
            baseFee: { min: 3000, max: 5000 },
            extraUnitMinutes: { min: 30, max: 30 },
            extraUnitFee: { min: 1000, max: 1000 },
          },
        },
      ],
    });

    const query = mocks.prisma.merchant.findMany.mock.calls[0]?.[0];
    expect(query.where).toEqual({
      ...usableMerchantWhere,
      latitude: { not: null },
      longitude: { not: null },
    });
    expect(query.select.photos.take).toBe(1);
    expect(query.select.booth.select.agents.where).toEqual(mocks.activeAgentWhere);
    expect(query.select.booth.select.agents.select.staff.select.feePolicies.where).toEqual({
      effectiveFrom: { lte: now },
    });
    expect(query.take).toBe(MAP_MERCHANT_LIMIT);
  });

  it("사진 · 요금표 · 부스가 없으면 null 로 둔다", async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue([
      row({ id: 2, photos: [], booth: { agents: [] } }),
      row({ id: 3, photos: [], booth: null }),
    ]);

    const { merchants } = await listMapMerchants();

    expect(
      merchants.map((merchant) => ({
        id: merchant.id,
        photoUrl: merchant.photoUrl,
        feeRange: merchant.feeRange,
      })),
    ).toEqual([
      { id: 2, photoUrl: null, feeRange: null },
      { id: 3, photoUrl: null, feeRange: null },
    ]);
  });

  it("좌표가 비어 있는 행은 빼고 보낸다", async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue([row({ id: 4, latitude: null }), row()]);

    const { merchants } = await listMapMerchants();

    expect(merchants.map(({ id }) => id)).toEqual([1]);
  });

  it("최대 수에 닿으면 경고를 남긴다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.prisma.merchant.findMany.mockResolvedValue(
      Array.from({ length: MAP_MERCHANT_LIMIT }, (_, index) => row({ id: index + 1 })),
    );

    await listMapMerchants();

    expect(warn).toHaveBeenCalledWith("Map merchant list reached its limit", {
      limit: MAP_MERCHANT_LIMIT,
    });
  });
});
