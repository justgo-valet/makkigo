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

describe("formatBaseFee", () => {
  it("기본 시간 · 요금", () => {
    expect(formatBaseFee({ baseMinutes: 60, baseFee: 3000 })).toBe("발렛 기본 1시간 3,000원");
    expect(formatBaseFee({ baseMinutes: 90, baseFee: 0 })).toBe("발렛 기본 90분 0원");
  });
});
