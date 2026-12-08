import { describe, expect, it } from "vitest";

import { formatBaseFee, formatDistance } from "./formatters";

describe("formatDistance", () => {
  it.each([
    [0, "10m"],
    [123, "120m"],
    [996, "1.0km"],
    [2_449, "2.4km"],
    [12_345, "12km"],
  ])("%dm → %s", (meters, expected) => {
    expect(formatDistance(meters)).toBe(expected);
  });
});

const same = (value: number) => ({ min: value, max: value });

describe("formatBaseFee", () => {
  it("기본 시간 · 요금", () => {
    expect(formatBaseFee({ baseMinutes: same(60), baseFee: same(3000) })).toBe(
      "발렛 기본 1시간 3,000원",
    );
    expect(formatBaseFee({ baseMinutes: same(90), baseFee: same(0) })).toBe("발렛 기본 90분 0원");
  });

  it("기사마다 다르면 최저~최고", () => {
    expect(
      formatBaseFee({ baseMinutes: { min: 60, max: 120 }, baseFee: { min: 3000, max: 5000 } }),
    ).toBe("발렛 기본 1시간~2시간 3,000~5,000원");
  });
});
