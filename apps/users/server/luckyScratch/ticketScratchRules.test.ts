import { describe, expect, it } from "vitest";

import {
  isFirstSessionOfDay,
  isScratchCandidate,
  matchLuckyEvent,
  summarizeTicketScratch,
} from "./ticketScratchRules";

const at = (iso: string) => new Date(iso);

describe("isScratchCandidate", () => {
  const base = {
    id: 1,
    merchantId: 3,
    parkedAt: at("2026-12-05T10:00:00Z"),
    status: "PARKED" as const,
    ticketVersionId: 9,
  };

  it("티켓이 있고 주차가 끝난 세션만 후보", () => {
    expect(isScratchCandidate(base)).toBe(true);
    expect(isScratchCandidate({ ...base, status: "COMPLETED" })).toBe(true);
    expect(isScratchCandidate({ ...base, ticketVersionId: null })).toBe(false);
    expect(isScratchCandidate({ ...base, merchantId: null })).toBe(false);
    expect(isScratchCandidate({ ...base, parkedAt: null, status: "ARRIVING" })).toBe(false);
    expect(isScratchCandidate({ ...base, status: "CANCELLED" })).toBe(false);
  });
});

describe("matchLuckyEvent", () => {
  const events = [
    {
      id: 1,
      startsAt: at("2026-12-01T00:00:00Z"),
      endsAt: at("2026-12-10T00:00:00Z"),
      merchantScope: "ALL" as const,
      merchantIds: [],
    },
    {
      id: 2,
      startsAt: at("2026-12-10T00:00:00Z"),
      endsAt: at("2026-12-20T00:00:00Z"),
      merchantScope: "SELECTED" as const,
      merchantIds: [7],
    },
  ];

  it("주차 시각이 기간 안([시작, 끝))이고 스토어가 대상인 이벤트", () => {
    expect(matchLuckyEvent(events, 3, at("2026-12-01T00:00:00Z"))?.id).toBe(1);
    expect(matchLuckyEvent(events, 3, at("2026-12-09T23:59:59Z"))?.id).toBe(1);
    expect(matchLuckyEvent(events, 3, at("2026-11-30T23:59:59Z"))).toBeNull();
    expect(matchLuckyEvent(events, 7, at("2026-12-10T00:00:00Z"))?.id).toBe(2);
    expect(matchLuckyEvent(events, 3, at("2026-12-10T00:00:00Z"))).toBeNull();
    expect(matchLuckyEvent(events, 7, at("2026-12-20T00:00:00Z"))).toBeNull();
  });
});

describe("isFirstSessionOfDay", () => {
  // 한국 시간 12.05 하루 = 12.04 15:00Z ~ 12.05 15:00Z
  const first = { id: 10, merchantId: 3, parkedAt: at("2026-12-04T15:30:00Z") };
  const second = { id: 11, merchantId: 3, parkedAt: at("2026-12-05T09:00:00Z") };
  const otherMerchant = { id: 12, merchantId: 4, parkedAt: at("2026-12-04T15:10:00Z") };
  const previousDay = { id: 9, merchantId: 3, parkedAt: at("2026-12-04T14:59:00Z") };
  const all = [first, second, otherMerchant, previousDay];

  it("같은 스토어 · 같은 날 가장 먼저 주차한 세션만", () => {
    expect(isFirstSessionOfDay(first, all)).toBe(true);
    expect(isFirstSessionOfDay(second, all)).toBe(false);
    expect(isFirstSessionOfDay(otherMerchant, all)).toBe(true);
    expect(isFirstSessionOfDay(previousDay, all)).toBe(true);
  });

  it("같은 시각이면 id 가 작은 쪽", () => {
    const twin = { id: 13, merchantId: 3, parkedAt: first.parkedAt };
    expect(isFirstSessionOfDay(twin, [...all, twin])).toBe(false);
    expect(isFirstSessionOfDay(first, [...all, twin])).toBe(true);
  });
});

describe("summarizeTicketScratch", () => {
  const event = { id: 5, endsAt: at("2026-12-31T15:00:00Z") };
  const live = at("2026-12-06T00:00:00Z");
  const ended = at("2027-01-01T00:00:00Z");
  const row = (attempt: number, outcome: "WIN" | "RETRY" | "LOSE") => ({
    scratchId: attempt,
    attempt,
    outcome,
    prizeId: null,
    symbols: ["car", "ticket", "wheel"],
    prize: null,
    phoneConfirmed: false,
  });
  const summarize = (
    attempts: ReturnType<typeof row>[],
    overrides: { soldOut?: boolean; now?: Date } = {},
  ) =>
    summarizeTicketScratch({
      event,
      prizes: [],
      attempts,
      soldOut: overrides.soldOut ?? false,
      now: overrides.now ?? live,
    });

  it("첫 시도 전이면 1번을 긁을 수 있다", () => {
    expect(summarize([])).toMatchObject({ status: "READY", canScratch: true, nextAttempt: 1 });
  });

  it("한 번 더 뒤에는 다음 시도, 꽝 · 당첨 뒤에는 끝", () => {
    expect(summarize([row(1, "RETRY")])).toMatchObject({ status: "READY", nextAttempt: 2 });
    expect(summarize([row(2, "LOSE"), row(1, "RETRY")])).toMatchObject({
      status: "DONE",
      canScratch: false,
      nextAttempt: null,
      closedReason: null,
    });
    expect(summarize([row(1, "WIN")])).toMatchObject({ status: "DONE", canScratch: false });
  });

  it("이벤트가 끝나면 긁지 않은 칸은 사라지고, 한 번 더가 남았으면 끝났다고 알린다", () => {
    expect(summarize([], { now: ended }).status).toBe("NONE");
    expect(summarize([row(1, "RETRY")], { now: ended })).toMatchObject({
      status: "DONE",
      canScratch: false,
      closedReason: "ENDED",
    });
    expect(summarize([row(1, "LOSE")], { now: ended })).toMatchObject({
      status: "DONE",
      closedReason: null,
    });
  });

  it("상품이 모두 나가면 칸 대신 소진 안내", () => {
    expect(summarize([], { soldOut: true })).toMatchObject({
      status: "DONE",
      canScratch: false,
      closedReason: "SOLD_OUT",
    });
  });
});
