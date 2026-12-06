import { describe, expect, it } from "vitest";

import { buildLuckySymbols, luckyKstDayRange, pickLuckyOutcome } from "./luckyScratch";

const prizes = [
  { id: 1, probabilityPpm: 10_000 },
  { id: 2, probabilityPpm: 40_000 },
];

describe("pickLuckyOutcome", () => {
  it("상품 구간 → 한 번 더 구간 → 꽝, 경계는 반열린 구간", () => {
    expect(pickLuckyOutcome(0, prizes, 100_000)).toEqual({ outcome: "WIN", prizeId: 1 });
    expect(pickLuckyOutcome(9_999, prizes, 100_000)).toEqual({ outcome: "WIN", prizeId: 1 });
    expect(pickLuckyOutcome(10_000, prizes, 100_000)).toEqual({ outcome: "WIN", prizeId: 2 });
    expect(pickLuckyOutcome(49_999, prizes, 100_000)).toEqual({ outcome: "WIN", prizeId: 2 });
    expect(pickLuckyOutcome(50_000, prizes, 100_000)).toEqual({ outcome: "RETRY", prizeId: null });
    expect(pickLuckyOutcome(149_999, prizes, 100_000)).toEqual({ outcome: "RETRY", prizeId: null });
    expect(pickLuckyOutcome(150_000, prizes, 100_000)).toEqual({ outcome: "LOSE", prizeId: null });
  });
});

describe("buildLuckySymbols", () => {
  it("당첨은 그 상품 3개, 한 번 더는 retry 3개", () => {
    expect(buildLuckySymbols({ outcome: "WIN", prizeId: 2 }, [1, 2])).toEqual(["prize:2", "prize:2", "prize:2"]);
    expect(buildLuckySymbols({ outcome: "RETRY", prizeId: null }, [1, 2])).toEqual(["retry", "retry", "retry"]);
  });
  it("꽝은 3개가 같지 않고, 거의 당첨은 20% 안팎", () => {
    let nearMiss = 0;
    const runs = 5000;
    for (let i = 0; i < runs; i += 1) {
      const symbols = buildLuckySymbols({ outcome: "LOSE", prizeId: null }, [1, 2, 3]);
      expect(symbols).toHaveLength(3);
      expect(new Set(symbols).size).toBeGreaterThan(1);
      if (new Set(symbols).size === 2) nearMiss += 1;
    }
    expect(nearMiss / runs).toBeLessThan(0.23);
  });
});

describe("luckyKstDayRange", () => {
  it("한국 시간 0시 기준 하루", () => {
    const { start, end } = luckyKstDayRange(new Date("2026-12-06T15:30:00Z")); // 한국 12/7 00:30
    expect(start.toISOString()).toBe("2026-12-06T15:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-07T15:00:00.000Z");
  });
});
