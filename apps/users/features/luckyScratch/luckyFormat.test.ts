import { describe, expect, it } from "vitest";

import {
  formatLuckyDateTime,
  formatLuckyEndDate,
  formatProbability,
  formatTicketFootnote,
} from "./luckyFormat";

describe("luckyFormat", () => {
  it("확률은 소수 넷째 자리까지, 뒤의 0 은 지운다", () => {
    expect(formatProbability(1_000_000)).toBe("100%");
    expect(formatProbability(50_000)).toBe("5%");
    expect(formatProbability(1_000)).toBe("0.1%");
    expect(formatProbability(1)).toBe("0.0001%");
    expect(formatProbability(123_456)).toBe("12.3456%");
  });

  it("끝 시각이 한국 시간 0시면 전날까지로 보여 준다", () => {
    expect(formatLuckyEndDate("2026-12-31T15:00:00.000Z")).toBe("12.31");
    expect(formatLuckyEndDate("2026-12-31T05:00:00.000Z")).toBe("12.31");
  });

  it("뒷면 맨 아래 줄과 당첨 시각", () => {
    expect(formatTicketFootnote(7, "2026-12-31T15:00:00.000Z")).toBe("No. 000007 · 12.31까지");
    expect(formatTicketFootnote(null, null)).toBe("");
    expect(formatLuckyDateTime("2026-12-05T10:42:00.000Z")).toBe("12.05 19:42");
  });
});
