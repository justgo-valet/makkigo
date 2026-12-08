import { describe, expect, it } from "vitest";

import { luckyEventBodySchema, luckyPrizeBodySchema, percentToPpm, ticketWinPpm } from "@/libs/luckyEvent/contracts";

import { checkDeliveryUpdate, checkEventCreate, checkEventDelete, checkEventUpdate, checkPrizeCreate, checkPrizeDelete, checkPrizeUpdate } from "./luckyEventRules";

const day = (offset: number) => new Date(Date.UTC(2026, 11, 10 + offset));
const NOW = day(0);
const ONE_PRIZE = [{ probabilityPpm: 50_000 }];
const eventInput = (overrides: Partial<Record<string, unknown>> = {}) =>
  luckyEventBodySchema.parse({
    audience: "CUSTOMER",
    title: "12월 행운 스크래치",
    startsAt: day(1).toISOString(),
    endsAt: day(20).toISOString(),
    merchantScope: "ALL",
    merchantIds: [],
    retryProbabilityPpm: 100_000,
    dailyLimitPerPerson: null,
    rulesText: "기간: {기간}",
    ...overrides,
  });
const prizeInput = (overrides: Partial<Record<string, unknown>> = {}) =>
  luckyPrizeBodySchema.parse({
    name: "치킨",
    valueWon: 23_000,
    totalQuantity: 50,
    dailyQuantity: 5,
    probabilityPpm: 50_000,
    displayOrder: 0,
    imageStagingKey: null,
    ...overrides,
  });
const stored = (overrides: Partial<Record<string, unknown>> = {}) => ({
  audience: "CUSTOMER" as const,
  dailyLimitPerPerson: null as number | null,
  startsAt: day(-1),
  endsAt: day(20),
  merchantScope: "ALL" as const,
  merchantIds: [] as number[],
  retryProbabilityPpm: 100_000,
  ...overrides,
});

describe("이벤트 입력", () => {
  it("끝이 시작보다 앞이면 거절", () => {
    expect(luckyEventBodySchema.safeParse({ ...eventInput(), startsAt: day(5).toISOString(), endsAt: day(2).toISOString() }).success).toBe(false);
  });
  it("고른 스토어만인데 스토어가 없으면 거절", () => {
    expect(() => eventInput({ merchantScope: "SELECTED", merchantIds: [] })).toThrow();
  });
  it("% → ppm 은 넷째 자리까지", () => {
    expect(percentToPpm(0.1234)).toBe(1234);
    expect(percentToPpm(100)).toBe(1_000_000);
  });
  it("한 번 더 최대 횟수는 어드민에서 받지 않음", () => {
    expect(luckyEventBodySchema.safeParse({ ...eventInput(), maxRetries: 1 }).success).toBe(false);
  });
  it("티켓 한 장 당첨 확률 = 상품 확률 × (1 + r + r² + r³)", () => {
    expect(ticketWinPpm(10_000, 100_000)).toBe(11_110);
    expect(ticketWinPpm(10_000, 0)).toBe(10_000);
    expect(ticketWinPpm(0, 500_000)).toBe(0);
  });
  it("하루 수량은 총 수량보다 클 수 없음", () => {
    expect(() => prizeInput({ totalQuantity: 3, dailyQuantity: 5 })).toThrow();
  });
});

describe("이벤트 만들기 · 고치기", () => {
  it("끝 시각이 지났으면 만들 수 없음", () => {
    expect(checkEventCreate(eventInput({ startsAt: day(-5).toISOString(), endsAt: day(-1).toISOString() }), ONE_PRIZE, NOW)).toBe("EVENT_PAST_END");
  });
  it("시작 시각이 지금이거나 지났으면 만들 수 없음(상품을 넣기 전에 시작되지 않게)", () => {
    expect(checkEventCreate(eventInput({ startsAt: NOW.toISOString() }), ONE_PRIZE, NOW)).toBe("EVENT_PAST_START");
    expect(checkEventCreate(eventInput({ startsAt: day(-1).toISOString() }), ONE_PRIZE, NOW)).toBe("EVENT_PAST_START");
    expect(checkEventCreate(eventInput(), ONE_PRIZE, NOW)).toBeNull();
  });
  it("상품 없이는 만들 수 없고, 상품 확률 합 + 한 번 더 확률은 100% 이하 · 상품은 10개까지", () => {
    expect(checkEventCreate(eventInput(), [], NOW)).toBe("PRIZES_REQUIRED");
    expect(checkEventCreate(eventInput(), [{ probabilityPpm: 900_000 }], NOW)).toBeNull();
    expect(checkEventCreate(eventInput(), [{ probabilityPpm: 900_001 }], NOW)).toBe("PROBABILITY_OVER");
    expect(checkEventCreate(eventInput(), Array.from({ length: 11 }, () => ({ probabilityPpm: 0 })), NOW)).toBe("TOO_MANY_PRIZES");
  });
  it("시작 전 이벤트의 시작 시각을 지난 시각으로 당길 수 없음", () => {
    expect(checkEventUpdate(stored({ startsAt: day(2) }), eventInput({ startsAt: day(-1).toISOString() }), 0, NOW)).toBe("EVENT_PAST_START");
  });
  it("시작 전에는 무엇이든 바꿀 수 있음", () => {
    expect(checkEventUpdate(stored({ startsAt: day(2) }), eventInput({ retryProbabilityPpm: 0, merchantScope: "SELECTED", merchantIds: [3] }), 0, NOW)).toBeNull();
  });
  it("진행 중에는 이름 · 끝 시각 · 유의사항만", () => {
    const live = stored();
    expect(checkEventUpdate(live, eventInput({ startsAt: day(-1).toISOString(), title: "새 이름", endsAt: day(30).toISOString() }), 0, NOW)).toBeNull();
    expect(checkEventUpdate(live, eventInput({ startsAt: day(-1).toISOString(), retryProbabilityPpm: 0 }), 0, NOW)).toBe("EVENT_LOCKED_FIELD");
    expect(checkEventUpdate(live, eventInput({ startsAt: day(-2).toISOString() }), 0, NOW)).toBe("EVENT_LOCKED_FIELD");
    expect(checkEventUpdate(live, eventInput({ startsAt: day(-1).toISOString(), merchantScope: "SELECTED", merchantIds: [1] }), 0, NOW)).toBe("EVENT_LOCKED_FIELD");
  });
  it("진행 중 고른 스토어는 순서만 달라도 같은 목록이면 통과", () => {
    const live = stored({ merchantScope: "SELECTED", merchantIds: [2, 1] });
    expect(checkEventUpdate(live, eventInput({ startsAt: day(-1).toISOString(), merchantScope: "SELECTED", merchantIds: [1, 2] }), 0, NOW)).toBeNull();
  });
  it("대상(고객 / 발렛 기사)은 시작 전에도 바꿀 수 없음", () => {
    expect(checkEventUpdate(stored({ startsAt: day(2) }), eventInput({ audience: "AGENT" }), 0, NOW)).toBe("EVENT_LOCKED_FIELD");
  });
  it("진행 중에는 하루 장수도 바꿀 수 없음", () => {
    expect(checkEventUpdate(stored({ dailyLimitPerPerson: 10 }), eventInput({ startsAt: day(-1).toISOString(), dailyLimitPerPerson: 20 }), 0, NOW)).toBe("EVENT_LOCKED_FIELD");
    expect(checkEventUpdate(stored({ startsAt: day(2), dailyLimitPerPerson: 10 }), eventInput({ dailyLimitPerPerson: 20 }), 0, NOW)).toBeNull();
  });
  it("끝난 이벤트는 고칠 수 없음", () => {
    expect(checkEventUpdate(stored({ startsAt: day(-10), endsAt: day(-1) }), eventInput(), 0, NOW)).toBe("EVENT_ENDED");
  });
  it("상품 확률 + 한 번 더 확률이 100%를 넘으면 거절", () => {
    expect(checkEventUpdate(stored({ startsAt: day(2) }), eventInput({ retryProbabilityPpm: 200_000 }), 800_001, NOW)).toBe("PROBABILITY_OVER");
    expect(checkEventUpdate(stored({ startsAt: day(2) }), eventInput({ retryProbabilityPpm: 200_000 }), 800_000, NOW)).toBeNull();
  });
  it("시작한 이벤트는 지울 수 없음", () => {
    expect(checkEventDelete({ startsAt: day(2), endsAt: day(5) }, NOW)).toBeNull();
    expect(checkEventDelete({ startsAt: day(-1), endsAt: day(5) }, NOW)).toBe("EVENT_STARTED");
  });
});

describe("상품", () => {
  const upcoming = { startsAt: day(2), endsAt: day(20), retryProbabilityPpm: 100_000 };
  const live = { startsAt: day(-1), endsAt: day(20), retryProbabilityPpm: 100_000 };
  const storedPrize = { totalQuantity: 50, dailyQuantity: 5, probabilityPpm: 50_000, wonCount: 10 };

  it("상품은 시작 전에 더하고, 상품 없이 시작된 이벤트만 진행 중에도 더할 수 있음", () => {
    expect(checkPrizeCreate(upcoming, [], prizeInput(), NOW)).toBeNull();
    expect(checkPrizeCreate(live, [], prizeInput(), NOW)).toBeNull();
    expect(checkPrizeCreate(live, [{ probabilityPpm: 10_000 }], prizeInput(), NOW)).toBe("PRIZES_LOCKED");
  });
  it("확률 합이 100%를 넘으면 거절", () => {
    // 다른 상품 850,001 + 이 상품 50,000 + 한 번 더 100,000 = 100% 초과
    expect(checkPrizeCreate(upcoming, [{ probabilityPpm: 850_001 }], prizeInput(), NOW)).toBe("PROBABILITY_OVER");
    // 정확히 100% 는 허용
    expect(checkPrizeCreate(upcoming, [{ probabilityPpm: 850_000 }], prizeInput(), NOW)).toBeNull();
  });
  it("상품은 10개까지", () => {
    expect(checkPrizeCreate(upcoming, Array.from({ length: 10 }, () => ({ probabilityPpm: 0 })), prizeInput(), NOW)).toBe("TOO_MANY_PRIZES");
  });
  it("진행 중에는 확률을 못 바꾸고 수량은 늘리기만", () => {
    expect(checkPrizeUpdate(live, [], storedPrize, prizeInput({ totalQuantity: 80, dailyQuantity: 8 }), NOW)).toBeNull();
    expect(checkPrizeUpdate(live, [], storedPrize, prizeInput({ dailyQuantity: null }), NOW)).toBeNull();
    expect(checkPrizeUpdate(live, [], storedPrize, prizeInput({ probabilityPpm: 60_000 }), NOW)).toBe("EVENT_LOCKED_FIELD");
    expect(checkPrizeUpdate(live, [], storedPrize, prizeInput({ totalQuantity: 40 }), NOW)).toBe("QUANTITY_DECREASE");
    expect(checkPrizeUpdate(live, [], storedPrize, prizeInput({ dailyQuantity: 4 }), NOW)).toBe("QUANTITY_DECREASE");
    expect(checkPrizeUpdate(live, [], { ...storedPrize, dailyQuantity: null }, prizeInput({ dailyQuantity: 9 }), NOW)).toBe("QUANTITY_DECREASE");
  });
  it("이미 당첨된 수보다 적게 정할 수 없음", () => {
    expect(checkPrizeUpdate(upcoming, [], storedPrize, prizeInput({ totalQuantity: 9 }), NOW)).toBe("QUANTITY_BELOW_WON");
  });
  it("당첨이 나온 상품 · 진행 중 이벤트의 상품은 지울 수 없음", () => {
    expect(checkPrizeDelete(upcoming, 0, 1, NOW)).toBeNull();
    expect(checkPrizeDelete(upcoming, 1, 1, NOW)).toBe("PRIZES_LOCKED");
    expect(checkPrizeDelete(live, 0, 1, NOW)).toBe("PRIZES_LOCKED");
    expect(checkPrizeDelete(upcoming, 0, 0, NOW)).toBe("LAST_PRIZE");
  });
});

describe("지급 처리 규칙", () => {
  it("보냄은 출차 완료 뒤에만", () => {
    expect(checkDeliveryUpdate("SENT", "PARKED")).toBe("SESSION_NOT_COMPLETED");
    expect(checkDeliveryUpdate("SENT", "COMPLETED")).toBeNull();
    expect(checkDeliveryUpdate("CANCELLED", "PARKED")).toBeNull();
  });
});
