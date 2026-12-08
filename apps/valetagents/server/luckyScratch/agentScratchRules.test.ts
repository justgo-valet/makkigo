import { describe, expect, it } from "vitest";

import {
  buildTicketScratch,
  checkAgentScratchSession,
  isAgentEventFor,
  nextLuckyAttempt,
  renderLuckyRules,
} from "./agentScratchRules";

const parkedAt = new Date("2026-12-06T03:00:00.000Z");
const parked = { status: "PARKED", parkedAt, parkedById: 7, ticketVersionId: 3 };

describe("checkAgentScratchSession", () => {
  it("lets the staff who parked the car scratch its ticket", () => {
    expect(checkAgentScratchSession(parked, 7)).toEqual({ ok: true, parkedAt });
    expect(checkAgentScratchSession({ ...parked, status: "COMPLETED" }, 7).ok).toBe(true);
    expect(checkAgentScratchSession({ ...parked, status: "PICKUP_REQUESTED" }, 7).ok).toBe(true);
  });

  it("rejects another staff's parking", () => {
    expect(checkAgentScratchSession(parked, 8)).toEqual({ ok: false, reason: "NOT_MY_PARKING" });
    expect(checkAgentScratchSession({ ...parked, parkedById: null }, 7)).toEqual({
      ok: false,
      reason: "NOT_MY_PARKING",
    });
  });

  it("rejects sessions that are not parked yet or were cancelled", () => {
    expect(checkAgentScratchSession({ ...parked, parkedAt: null }, 7)).toEqual({ ok: false, reason: "NOT_PARKED" });
    expect(checkAgentScratchSession({ ...parked, status: "ARRIVING" }, 7)).toEqual({
      ok: false,
      reason: "NOT_PARKED",
    });
    expect(checkAgentScratchSession({ ...parked, status: "CANCELLED" }, 7)).toEqual({
      ok: false,
      reason: "NOT_PARKED",
    });
  });

  it("needs an issued ticket", () => {
    expect(checkAgentScratchSession({ ...parked, ticketVersionId: null }, 7)).toEqual({
      ok: false,
      reason: "NO_TICKET",
    });
  });
});

describe("isAgentEventFor", () => {
  const event = {
    startsAt: new Date("2026-12-01T00:00:00.000Z"),
    endsAt: new Date("2026-12-31T00:00:00.000Z"),
    merchantScope: "SELECTED" as const,
    merchantIds: [1, 2],
  };

  it("matches when the car was parked inside the period at a target merchant", () => {
    expect(isAgentEventFor(event, 1, parkedAt)).toBe(true);
    expect(isAgentEventFor(event, 3, parkedAt)).toBe(false);
    expect(isAgentEventFor({ ...event, merchantScope: "ALL" }, 3, parkedAt)).toBe(true);
    expect(isAgentEventFor({ ...event, merchantScope: "ALL" }, null, parkedAt)).toBe(false);
  });

  it("uses [startsAt, endsAt)", () => {
    expect(isAgentEventFor(event, 1, event.startsAt)).toBe(true);
    expect(isAgentEventFor(event, 1, event.endsAt)).toBe(false);
  });
});

describe("nextLuckyAttempt", () => {
  it("opens the first attempt, then follows retries up to maxRetries", () => {
    expect(nextLuckyAttempt([], 3)).toBe(1);
    expect(nextLuckyAttempt([{ attempt: 1, outcome: "LOSE" }], 3)).toBeNull();
    expect(nextLuckyAttempt([{ attempt: 1, outcome: "RETRY" }], 3)).toBe(2);
    expect(nextLuckyAttempt([{ attempt: 3, outcome: "RETRY" }], 3)).toBe(4);
    expect(nextLuckyAttempt([{ attempt: 4, outcome: "RETRY" }], 3)).toBeNull();
    expect(nextLuckyAttempt([{ attempt: 1, outcome: "RETRY" }], 0)).toBeNull();
  });
});

describe("buildTicketScratch", () => {
  const now = new Date("2026-12-06T05:00:00.000Z");
  const event = { id: 9, endsAt: new Date("2026-12-31T00:00:00.000Z"), maxRetries: 3, dailyLimitPerPerson: 2 };
  const lose = { attempt: 1, outcome: "LOSE" as const, prizeId: null, symbols: ["car", "ticket", "wheel"] };
  const retry = { attempt: 1, outcome: "RETRY" as const, prizeId: null, symbols: ["retry", "retry", "retry"] };

  it("is ready when nothing was scratched yet", () => {
    expect(buildTicketScratch({ event, results: [], now, todayUsed: 0, soldOut: false })).toEqual({
      eventId: 9,
      status: "READY",
      results: [],
      canScratch: true,
      nextAttempt: 1,
      closedReason: null,
    });
  });

  it("is done after a final result", () => {
    const scratch = buildTicketScratch({ event, results: [lose], now, todayUsed: 2, soldOut: true });
    expect(scratch).toMatchObject({ status: "DONE", canScratch: false, nextAttempt: null, closedReason: null });
  });

  it("stops new tickets at the daily limit but keeps retries open", () => {
    expect(buildTicketScratch({ event, results: [], now, todayUsed: 2, soldOut: false })).toMatchObject({
      status: "LIMIT",
      canScratch: false,
    });
    expect(buildTicketScratch({ event, results: [retry], now, todayUsed: 2, soldOut: false })).toMatchObject({
      status: "READY",
      canScratch: true,
      nextAttempt: 2,
    });
    expect(
      buildTicketScratch({ event: { ...event, dailyLimitPerPerson: null }, results: [], now, todayUsed: 99, soldOut: false }),
    ).toMatchObject({ status: "READY" });
  });

  it("closes when the event ended or every prize is gone", () => {
    expect(
      buildTicketScratch({ event: { ...event, endsAt: now }, results: [], now, todayUsed: 0, soldOut: false }),
    ).toMatchObject({ status: "CLOSED", closedReason: "ENDED", canScratch: false });
    expect(buildTicketScratch({ event, results: [retry], now, todayUsed: 0, soldOut: true })).toMatchObject({
      status: "CLOSED",
      closedReason: "SOLD_OUT",
    });
  });

  it("sorts results by attempt", () => {
    const second = { ...lose, attempt: 2 };
    const scratch = buildTicketScratch({ event, results: [second, retry], now, todayUsed: 1, soldOut: false });
    expect(scratch.results.map(({ attempt }) => attempt)).toEqual([1, 2]);
  });
});

describe("renderLuckyRules", () => {
  const base = {
    rulesText: "기간: {기간}\n\n{대상 스토어}에서 하루 {하루 장수}장까지 긁어요.",
    startsAt: new Date("2026-11-30T15:00:00.000Z"),
    endsAt: new Date("2026-12-31T15:00:00.000Z"),
    merchantNames: null,
    dailyLimit: 10,
  };

  it("fills the period in Korean time, the merchants and the daily limit", () => {
    expect(renderLuckyRules(base)).toEqual([
      "기간: 2026.12.1 00:00 ~ 2027.1.1 00:00",
      "마끼고 제휴 스토어에서 하루 10장까지 긁어요.",
    ]);
  });

  it("lists selected merchants and shortens long lists", () => {
    expect(renderLuckyRules({ ...base, merchantNames: ["가", "나"] })[1]).toBe("가, 나에서 하루 10장까지 긁어요.");
    expect(renderLuckyRules({ ...base, merchantNames: ["가", "나", "다", "라", "마"] })[1]).toBe(
      "가, 나, 다 외 2곳에서 하루 10장까지 긁어요.",
    );
  });
});
