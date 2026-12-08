import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: { merchant: { updateMany: vi.fn() } },
  findAddressCoordinates: vi.fn(),
  findDrivingDuration: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("database", () => ({ prisma: mocks.prisma }));
vi.mock("@/server/location/kakaoApi", () => ({
  findAddressCoordinates: mocks.findAddressCoordinates,
  findDrivingDuration: mocks.findDrivingDuration,
}));

import { estimateArrivalAt } from "./estimateArrivalAt";

const origin = { latitude: 37.5, longitude: 127.0 };
const merchantWithCoordinates = {
  id: 1,
  address: "서울 중구 다산로 85",
  latitude: 37.55,
  longitude: 127.01,
};
const merchantWithoutCoordinates = { ...merchantWithCoordinates, latitude: null, longitude: null };

describe("estimateArrivalAt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("경로를 찾으면 예상 시각과 ESTIMATED 를 돌려준다", async () => {
    mocks.findDrivingDuration.mockResolvedValue({ durationSeconds: 600, resultCode: 0 });

    const result = await estimateArrivalAt(origin, merchantWithCoordinates);

    expect(result.outcome).toBe("ESTIMATED");
    expect(result.kakaoResultCode).toBe(0);
    expect(result.expectedArrivalAt).toBeInstanceOf(Date);
  });

  it("스토어 주소로 좌표를 못 찾으면 MERCHANT_COORDINATES_NOT_FOUND", async () => {
    mocks.findAddressCoordinates.mockResolvedValue(null);

    const result = await estimateArrivalAt(origin, merchantWithoutCoordinates);

    expect(result).toEqual({
      expectedArrivalAt: null,
      outcome: "MERCHANT_COORDINATES_NOT_FOUND",
      kakaoResultCode: null,
    });
    expect(mocks.findDrivingDuration).not.toHaveBeenCalled();
  });

  it("길찾기가 경로를 못 내면 NO_ROUTE 와 카카오 결과 코드를 돌려준다", async () => {
    mocks.findDrivingDuration.mockResolvedValue({ durationSeconds: null, resultCode: 102 });

    const result = await estimateArrivalAt(origin, merchantWithCoordinates);

    expect(result).toEqual({ expectedArrivalAt: null, outcome: "NO_ROUTE", kakaoResultCode: 102 });
  });

  it("카카오 API 가 실패하면 KAKAO_ERROR", async () => {
    mocks.findDrivingDuration.mockRejectedValue(new Error("Kakao API responded 401"));

    const result = await estimateArrivalAt(origin, merchantWithCoordinates);

    expect(result).toEqual({
      expectedArrivalAt: null,
      outcome: "KAKAO_ERROR",
      kakaoResultCode: null,
    });
  });
});
