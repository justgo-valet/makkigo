import { describe, expect, it } from "vitest";

import { deliveryLabel, formatDateTime, formatProbability, formatUntil, splitByToday, ticketMark } from "./formatters";

import type { LuckyTicket, LuckyTicketScratch } from "@/libs/luckyScratch/contracts";

const ticket = (
  parkedAt: string,
  scratch: Partial<LuckyTicketScratch> | null = null,
  parkedBeforeEvent = false,
): LuckyTicket => ({
  sessionId: 1,
  status: "PARKED",
  plateNumber: "12가3456",
  merchantName: "스토어",
  ticketNumber: 7,
  parkedAt,
  design: { version: 1, shape: "RECTANGLE", backgroundColor: "#ffffff", layers: [] },
  scratch: scratch && {
    eventId: 1,
    status: "READY",
    results: [],
    canScratch: true,
    nextAttempt: 1,
    closedReason: null,
    ...scratch,
  },
  parkedBeforeEvent,
});

describe("lucky scratch formatters", () => {
  it("formats ppm as a percent with up to four decimals", () => {
    expect(formatProbability(100_000)).toBe("10%");
    expect(formatProbability(12_345)).toBe("1.2345%");
    expect(formatProbability(1)).toBe("0.0001%");
    expect(formatProbability(0)).toBe("0%");
  });

  it("formats Korean time", () => {
    expect(formatDateTime("2026-12-06T05:32:00.000Z")).toBe("12.6 (일) 14:32");
    expect(formatUntil("2026-12-31T15:00:00.000Z")).toBe("12.31까지");
  });

  it("splits today's tickets by Korean day", () => {
    const now = Date.parse("2026-12-06T01:00:00.000Z");
    const today = ticket("2026-12-05T15:30:00.000Z");
    const yesterday = ticket("2026-12-05T14:30:00.000Z");
    expect(splitByToday([today, yesterday], now)).toEqual({ today: [today], earlier: [yesterday] });
  });

  it("marks scratchable, won and closed tickets", () => {
    const at = "2026-12-06T01:00:00.000Z";
    expect(ticketMark(ticket(at))).toBeNull();
    expect(ticketMark(ticket(at, null, true))).toEqual({ label: "시작 전 주차", tone: "muted" });
    expect(ticketMark(ticket(at, {}))).toEqual({ label: "긁기", tone: "scratch" });
    expect(
      ticketMark(ticket(at, { status: "DONE", results: [{ attempt: 1, outcome: "WIN", prizeId: 1, symbols: [] }] })),
    ).toEqual({ label: "당첨", tone: "win" });
    expect(ticketMark(ticket(at, { status: "CLOSED", closedReason: "SOLD_OUT" }))?.label).toBe("상품 소진");
    expect(ticketMark(ticket(at, { status: "LIMIT" }))?.label).toBe("오늘 장수 끝");
  });

  it("waits for checkout before contact", () => {
    expect(deliveryLabel({ deliveryStatus: "PENDING", session: { status: "PARKED" } as never })).toBe(
      "출차 완료 뒤 연락",
    );
    expect(deliveryLabel({ deliveryStatus: "PENDING", session: { status: "COMPLETED" } as never })).toBe("연락 대기");
    expect(deliveryLabel({ deliveryStatus: "SENT", session: { status: "COMPLETED" } as never })).toBe("보냄");
  });
});
