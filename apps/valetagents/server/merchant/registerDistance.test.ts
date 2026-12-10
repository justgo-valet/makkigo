import { describe, expect, it } from "vitest";

import { distanceMeters, isWithinRegisterRadius } from "./registerDistance";

describe("distanceMeters", () => {
  it("위도 0.001도는 약 111m", () => {
    const distance = distanceMeters({ latitude: 37.5, longitude: 127 }, { latitude: 37.501, longitude: 127 });
    expect(distance).toBeGreaterThan(110);
    expect(distance).toBeLessThan(112);
  });
});

describe("isWithinRegisterRadius", () => {
  it("50m 안이면 등록, 오차 반경만큼 더 봐주되 오차는 50m까지만", () => {
    expect(isWithinRegisterRadius(50, 0)).toBe(true);
    expect(isWithinRegisterRadius(51, 0)).toBe(false);
    expect(isWithinRegisterRadius(80, 30)).toBe(true);
    expect(isWithinRegisterRadius(81, 30)).toBe(false);
    expect(isWithinRegisterRadius(100, 500)).toBe(true);
    expect(isWithinRegisterRadius(101, 500)).toBe(false);
  });
});
