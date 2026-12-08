import { describe, expect, it } from "vitest";

import {
  areaCenter,
  distanceMeters,
  isInArea,
  isSameArea,
  merchantsInArea,
  pickStartView,
  SEOUL_CITY_HALL,
} from "./merchantMapArea";

const gangnam = { id: 1, latitude: 37.4979, longitude: 127.0276 };
const jamsil = { id: 2, latitude: 37.5133, longitude: 127.1001 };
const myLocation = { latitude: 37.5, longitude: 127.03 };

describe("pickStartView", () => {
  it("내 위치가 있으면 내 위치", () => {
    expect(
      pickStartView({ myLocation, selectedMerchantId: 1, merchants: [gangnam, jamsil] }),
    ).toEqual({ kind: "myLocation", center: myLocation });
  });

  it("내 위치가 없으면 마지막에 고른 스토어", () => {
    expect(
      pickStartView({ myLocation: null, selectedMerchantId: 2, merchants: [gangnam, jamsil] }),
    ).toEqual({
      kind: "selectedMerchant",
      center: { latitude: jamsil.latitude, longitude: jamsil.longitude },
    });
  });

  it("고른 스토어가 지도에 없으면(좌표 없음 · 고를 수 없음) 스토어 전부", () => {
    expect(
      pickStartView({ myLocation: null, selectedMerchantId: 9, merchants: [gangnam, jamsil] }),
    ).toEqual({
      kind: "allMerchants",
      points: [
        { latitude: gangnam.latitude, longitude: gangnam.longitude },
        { latitude: jamsil.latitude, longitude: jamsil.longitude },
      ],
    });
  });

  it("스토어도 없으면 서울 시청", () => {
    expect(pickStartView({ myLocation: null, selectedMerchantId: null, merchants: [] })).toEqual({
      kind: "cityHall",
      center: SEOUL_CITY_HALL,
    });
  });
});

describe("distanceMeters", () => {
  it("같은 점은 0", () => {
    expect(distanceMeters(myLocation, myLocation)).toBe(0);
  });

  it("강남역 ~ 잠실역은 약 6.6km", () => {
    expect(distanceMeters(gangnam, jamsil)).toBeGreaterThan(6_400);
    expect(distanceMeters(gangnam, jamsil)).toBeLessThan(6_800);
  });
});

describe("지도 범위", () => {
  const area = { south: 37.49, west: 127.0, north: 37.52, east: 127.05 };

  it("경계 위 점은 안에 있음", () => {
    expect(isInArea(area, { latitude: 37.49, longitude: 127.05 })).toBe(true);
    expect(isInArea(area, jamsil)).toBe(false);
  });

  it("가운데", () => {
    expect(areaCenter(area).latitude).toBeCloseTo(37.505);
    expect(areaCenter(area).longitude).toBeCloseTo(127.025);
  });

  it("1m 안쪽 차이는 같은 범위", () => {
    expect(isSameArea(area, { ...area, north: area.north + 0.000_001 })).toBe(true);
    expect(isSameArea(area, { ...area, north: area.north + 0.001 })).toBe(false);
  });

  it("범위 안 스토어만 가까운 순, 거리가 같으면 id 순", () => {
    const twin = { ...gangnam, id: 3 };
    const result = merchantsInArea([twin, jamsil, gangnam], area, myLocation);

    expect(result.map(({ merchant }) => merchant.id)).toEqual([1, 3]);
    expect(result[0]?.distanceMeters).toBeGreaterThan(0);
  });
});
