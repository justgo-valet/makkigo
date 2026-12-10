import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    merchant: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  },
  findAddressCoordinates: vi.fn(),
  usableMerchantWhere: { deletedAt: null, booth: { agents: { some: {} } } },
}));

vi.mock("database", () => ({
  prisma: mocks.prisma,
  usableMerchantWhere: mocks.usableMerchantWhere,
}));
vi.mock("@/server/location/kakaoApi", () => ({
  findAddressCoordinates: mocks.findAddressCoordinates,
}));

import {
  fillMerchantCoordinates,
  MERCHANT_COORDINATE_BATCH,
  pickRandom,
} from "./fillMerchantCoordinates";

const { usableMerchantWhere } = mocks;

const missingCoordinates = { OR: [{ latitude: null }, { longitude: null }] };
const firstItem = () => 0;

describe("fillMerchantCoordinates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.merchant.updateMany.mockResolvedValue({ count: 1 });
    mocks.prisma.merchant.count.mockResolvedValue(0);
  });

  it("찾은 좌표만 채우고 못 찾은 스토어는 세어 둔다", async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue([
      { id: 1, address: "서울 강남구 도산대로 1" },
      { id: 2, address: "찾을 수 없는 주소" },
    ]);
    mocks.findAddressCoordinates.mockImplementation(async (address: string) =>
      address.startsWith("서울") ? { latitude: 37.5, longitude: 127.03 } : null,
    );
    mocks.prisma.merchant.count.mockResolvedValue(1);

    await expect(fillMerchantCoordinates(firstItem)).resolves.toEqual({
      filled: 1,
      notFound: 1,
      remaining: 1,
    });
    expect(mocks.prisma.merchant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                usableMerchantWhere,
                { deletedAt: null, tickets: { some: { deletedAt: null, versions: { some: {} } } } },
              ],
            },
            missingCoordinates,
            { reviewOnly: false },
          ],
        },
      }),
    );
    expect(mocks.prisma.merchant.updateMany).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.merchant.updateMany).toHaveBeenCalledWith({
      where: { id: 1, ...missingCoordinates },
      data: { latitude: 37.5, longitude: 127.03 },
    });
  });

  it("그사이 다른 곳에서 좌표를 채운 스토어는 덮지 않는다", async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue([{ id: 3, address: "서울 중구 세종대로 1" }]);
    mocks.findAddressCoordinates.mockResolvedValue({ latitude: 37.56, longitude: 126.97 });
    mocks.prisma.merchant.updateMany.mockResolvedValue({ count: 0 });

    await expect(fillMerchantCoordinates(firstItem)).resolves.toEqual({
      filled: 0,
      notFound: 0,
      remaining: 0,
    });
  });

  it(`한 번에 최대 ${MERCHANT_COORDINATE_BATCH}곳만 주소로 찾는다`, async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue(
      Array.from({ length: MERCHANT_COORDINATE_BATCH + 5 }, (_, index) => ({
        id: index + 1,
        address: `주소 ${index + 1}`,
      })),
    );
    mocks.findAddressCoordinates.mockResolvedValue(null);

    const result = await fillMerchantCoordinates(firstItem);

    expect(mocks.findAddressCoordinates).toHaveBeenCalledTimes(MERCHANT_COORDINATE_BATCH);
    expect(result.notFound).toBe(MERCHANT_COORDINATE_BATCH);
  });

  it("카카오 요청이 실패하면 작업을 실패로 넘긴다", async () => {
    mocks.prisma.merchant.findMany.mockResolvedValue([{ id: 1, address: "서울" }]);
    mocks.findAddressCoordinates.mockRejectedValue(new Error("Kakao API responded 401"));

    await expect(fillMerchantCoordinates(firstItem)).rejects.toThrow("401");
    expect(mocks.prisma.merchant.updateMany).not.toHaveBeenCalled();
  });
});

describe("pickRandom", () => {
  it("겹치지 않게 size 개를 고른다", () => {
    const picked = pickRandom([1, 2, 3, 4, 5], 3, () => 0.99);

    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(picked.every((item) => [1, 2, 3, 4, 5].includes(item))).toBe(true);
  });

  it("후보가 적으면 있는 만큼만 고른다", () => {
    expect(pickRandom([1, 2], 5, () => 0)).toEqual([1, 2]);
    expect(pickRandom([], 5)).toEqual([]);
  });
});
