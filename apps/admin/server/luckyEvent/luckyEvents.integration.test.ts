import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { luckyEventBodySchema, luckyPrizeBodySchema } from "@/libs/luckyEvent/contracts";
import { connectTestDatabase, uniqueSuffix } from "@/test/testDatabase";

import type { PrismaClient } from "database";

// S3 는 부르지 않는다: staging 키를 그대로 최종 경로처럼 돌려준다
vi.mock("./luckyPrizeImages", () => ({
  finalizeLuckyPrizeImage: vi.fn(async (eventId: number, key: string) =>
    key === "bad" ? null : `merchants/final/lucky/${eventId}/${key}`,
  ),
  deleteLuckyPrizeImage: vi.fn(async () => undefined),
  presignLuckyPrizeImage: vi.fn(),
}));

process.env.IMAGE_BASE_URL = "https://images.example.test";

let prisma: PrismaClient;
let service: typeof import("./luckyEvents");
let adminId: number;
let merchantId: number;

const day = (offset: number) => new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
const eventBody = (overrides: Partial<Record<string, unknown>> = {}) =>
  luckyEventBodySchema.parse({
    audience: "CUSTOMER",
    title: "행운 스크래치 테스트",
    startsAt: day(1).toISOString(),
    endsAt: day(10).toISOString(),
    merchantScope: "ALL",
    merchantIds: [],
    retryProbabilityPpm: 100_000,
    dailyLimitPerPerson: null,
    rulesText: "기간: {기간}",
    ...overrides,
  });
const prizeBody = (overrides: Partial<Record<string, unknown>> = {}) =>
  luckyPrizeBodySchema.parse({
    name: "치킨 기프티콘",
    valueWon: 23_000,
    totalQuantity: 50,
    dailyQuantity: null,
    probabilityPpm: 50_000,
    displayOrder: 0,
    imageStagingKey: "photo.webp",
    ...overrides,
  });

// 이벤트는 상품과 함께 만든다. 기본은 확률 0 상품 하나(다른 테스트의 확률 합에 영향 없게)
const createEvent = (overrides: Partial<Record<string, unknown>> = {}, prizes = [prizeBody({ name: "기본 상품", probabilityPpm: 0 })]) =>
  service.createLuckyEvent(adminId, eventBody(overrides), prizes);

beforeAll(async () => {
  prisma = await connectTestDatabase();
  service = await import("./luckyEvents");
  const suffix = uniqueSuffix();
  adminId = (await prisma.admin.create({ data: { loginId: `lucky-${suffix}`, passwordHash: "x", name: "테스트" } })).id;
  merchantId = (await prisma.merchant.create({ data: { name: `행운 스토어 ${suffix}`, address: "서울" } })).id;
});

beforeEach(async () => {
  await prisma.luckyScratch.deleteMany();
  await prisma.luckyEvent.deleteMany();
});

afterAll(async () => {
  await prisma.luckyEvent.deleteMany();
  await prisma.merchant.deleteMany({ where: { id: merchantId } });
  await prisma.admin.deleteMany({ where: { id: adminId } });
  await prisma.$disconnect();
});

describe("행운 스크래치 이벤트 저장", () => {
  it("고른 스토어와 함께 만들고 상세로 읽는다", async () => {
    const created = await createEvent({ merchantScope: "SELECTED", merchantIds: [merchantId] });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const event = await service.readLuckyEvent(created.id);
    expect(event?.phase).toBe("UPCOMING");
    expect(event?.merchants.map(({ id }) => id)).toEqual([merchantId]);
  });

  it("없는 스토어를 고르면 거절", async () => {
    const created = await createEvent({ merchantScope: "SELECTED", merchantIds: [2_000_000_000] });
    expect(created).toEqual({ ok: false, reason: "MERCHANT_NOT_FOUND" });
  });

  it("기간이 겹치면 거절하고, 동시에 만들어도 하나만 저장", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => createEvent()));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok && result.reason === "EVENT_OVERLAP")).toHaveLength(4);
    const next = await createEvent({ startsAt: day(10).toISOString(), endsAt: day(20).toISOString() });
    expect(next.ok).toBe(true);
  });

  it("고객 이벤트와 발렛 기사 이벤트는 같은 기간에 함께 있을 수 있고, 상품 · 확률이 따로다", async () => {
    const customer = await createEvent();
    const agent = await createEvent({ audience: "AGENT", dailyLimitPerPerson: 10 });
    expect(customer.ok && agent.ok).toBe(true);
    if (!customer.ok || !agent.ok) return;
    expect(await createEvent({ audience: "AGENT" })).toEqual({ ok: false, reason: "EVENT_OVERLAP" });
    await service.createLuckyPrize(customer.id, prizeBody({ name: "치킨", probabilityPpm: 50_000 }));
    await service.createLuckyPrize(agent.id, prizeBody({ name: "주유 상품권", probabilityPpm: 200_000 }));
    expect((await service.readLuckyEvent(customer.id))?.prizes.map(({ name }) => name)).toEqual(["기본 상품", "치킨"]);
    const agentEvent = await service.readLuckyEvent(agent.id);
    expect(agentEvent?.audience).toBe("AGENT");
    expect(agentEvent?.dailyLimitPerPerson).toBe(10);
    expect(agentEvent?.prizes.map(({ name }) => name)).toEqual(["기본 상품", "주유 상품권"]);
  });

  it("상품 확률 합 + 한 번 더 확률이 100%를 넘지 않게 지킨다", async () => {
    const created = await createEvent({ retryProbabilityPpm: 900_000 });
    if (!created.ok) throw new Error("setup");
    expect((await service.createLuckyPrize(created.id, prizeBody({ probabilityPpm: 100_000 }))).ok).toBe(true);
    expect(await service.createLuckyPrize(created.id, prizeBody({ probabilityPpm: 1 }))).toEqual({ ok: false, reason: "PROBABILITY_OVER" });
    expect(await service.updateLuckyEvent(created.id, eventBody({ retryProbabilityPpm: 900_001 }))).toEqual({
      ok: false,
      reason: "PROBABILITY_OVER",
    });
  });

  it("사진 검사에 실패하면 상품을 만들지 않는다", async () => {
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    expect(await service.createLuckyPrize(created.id, prizeBody({ imageStagingKey: "bad" }))).toEqual({ ok: false, reason: "INVALID_UPLOAD" });
    expect(await prisma.luckyPrize.count({ where: { eventId: created.id } })).toBe(1);
  });

  it("상품 없이는 만들지 않고, 사진이 잘못된 상품이 있으면 이벤트도 만들지 않는다", async () => {
    expect(await createEvent({}, [])).toEqual({ ok: false, reason: "PRIZES_REQUIRED" });
    expect(await createEvent({}, [prizeBody(), prizeBody({ imageStagingKey: "bad" })])).toEqual({ ok: false, reason: "INVALID_UPLOAD" });
    expect(await createEvent({ retryProbabilityPpm: 960_000 }, [prizeBody()])).toEqual({ ok: false, reason: "PROBABILITY_OVER" });
    expect(await prisma.luckyEvent.count()).toBe(0);
    const created = await createEvent({}, [prizeBody({ name: "치킨" }), prizeBody({ name: "커피", displayOrder: 1 })]);
    if (!created.ok) throw new Error("setup");
    const event = await service.readLuckyEvent(created.id);
    expect(event?.prizes.map(({ name }) => name)).toEqual(["치킨", "커피"]);
  });

  it("시작 전 이벤트도 마지막 상품은 지울 수 없다", async () => {
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    const [only] = (await service.readLuckyEvent(created.id))?.prizes ?? [];
    expect(await service.deleteLuckyPrize(created.id, only!.id)).toEqual({ ok: false, reason: "LAST_PRIZE" });
  });

  it("진행 중 이벤트: 잠긴 칸은 못 바꾸고, 상품은 수량만 늘린다", async () => {
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    const prize = await service.createLuckyPrize(created.id, prizeBody());
    if (!prize.ok) throw new Error("setup");
    // 시작 시각을 지나게 옮겨 진행 중으로 만든다
    const startsAt = day(-1);
    await prisma.luckyEvent.update({ where: { id: created.id }, data: { startsAt } });
    const live = eventBody({ startsAt: startsAt.toISOString() });

    expect(await service.updateLuckyEvent(created.id, { ...live, title: "새 이름" })).toEqual({ ok: true });
    expect(await service.updateLuckyEvent(created.id, { ...live, retryProbabilityPpm: 0 })).toEqual({ ok: false, reason: "EVENT_LOCKED_FIELD" });
    expect(await service.createLuckyPrize(created.id, prizeBody())).toEqual({ ok: false, reason: "PRIZES_LOCKED" });
    expect(await service.updateLuckyPrize(created.id, prize.id, prizeBody({ totalQuantity: 80, imageStagingKey: null }))).toEqual({ ok: true });
    expect(await service.updateLuckyPrize(created.id, prize.id, prizeBody({ totalQuantity: 70, imageStagingKey: null }))).toEqual({
      ok: false,
      reason: "QUANTITY_DECREASE",
    });
    expect(await service.deleteLuckyPrize(created.id, prize.id)).toEqual({ ok: false, reason: "PRIZES_LOCKED" });
    expect(await service.deleteLuckyEvent(created.id)).toEqual({ ok: false, reason: "EVENT_STARTED" });
  });

  it("시작 시각이 지난 이벤트는 만들지 않고, 만든 이벤트의 한 번 더 최대 횟수는 3", async () => {
    expect(await createEvent({ startsAt: day(-1).toISOString() })).toEqual({
      ok: false,
      reason: "EVENT_PAST_START",
    });
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    expect((await prisma.luckyEvent.findUniqueOrThrow({ where: { id: created.id } })).maxRetries).toBe(3);
  });

  it("상품 없이 시작된 이벤트(예전에 만든 이벤트)는 진행 중에도 첫 상품을 더할 수 있다", async () => {
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    await prisma.luckyPrize.deleteMany({ where: { eventId: created.id } });
    await prisma.luckyEvent.update({ where: { id: created.id }, data: { startsAt: day(-1) } });
    expect((await service.createLuckyPrize(created.id, prizeBody())).ok).toBe(true);
    expect(await service.createLuckyPrize(created.id, prizeBody({ name: "커피" }))).toEqual({ ok: false, reason: "PRIZES_LOCKED" });
  });

  it("시작 전 이벤트는 지우면 목록에서 빠진다", async () => {
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    expect(await service.deleteLuckyEvent(created.id)).toEqual({ ok: true });
    expect((await service.listLuckyEvents()).some(({ id }) => id === created.id)).toBe(false);
    expect(await service.readLuckyEvent(created.id)).toBeNull();
  });
});

describe("행운 스크래치 당첨자 지급 처리", () => {
  it("출차 완료 전에는 보냄으로 못 바꾸고, 완료 뒤에는 처리자 · 메모와 함께 기록", async () => {
    const winners = await import("./luckyWinners");
    const created = await createEvent();
    if (!created.ok) throw new Error("setup");
    const prize = await service.createLuckyPrize(created.id, prizeBody());
    if (!prize.ok) throw new Error("setup");
    const session = await prisma.valetSession.create({
      data: { plateNumber: `12가${Math.floor(Math.random() * 9000) + 1000}`, merchantId, status: "PARKED", parkedAt: new Date() },
    });
    const scratch = await prisma.luckyScratch.create({
      data: {
        eventId: created.id,
        valetSessionId: session.id,
        attempt: 1,
        outcome: "WIN",
        prizeId: prize.id,
        symbols: [`prize:${prize.id}`, `prize:${prize.id}`, `prize:${prize.id}`],
        deliveryStatus: "PENDING",
      },
    });
    expect(await winners.updateLuckyDelivery(created.id, scratch.id, adminId, { status: "SENT", memo: null })).toEqual({
      ok: false,
      reason: "SESSION_NOT_COMPLETED",
    });
    expect(await winners.updateLuckyDelivery(created.id, scratch.id, adminId, { status: "UNREACHABLE", memo: "부재" })).toEqual({ ok: true });
    await prisma.valetSession.update({ where: { id: session.id }, data: { status: "COMPLETED", completedAt: new Date() } });
    expect(await winners.updateLuckyDelivery(created.id, scratch.id, adminId, { status: "SENT", memo: "문자 발송" })).toEqual({ ok: true });
    const list = await winners.listLuckyWinners(created.id, { page: 1 });
    expect(list.total).toBe(1);
    expect(list.winners[0]?.deliveryStatus).toBe("SENT");
    expect(list.winners[0]?.deliveryMemo).toBe("문자 발송");
    expect((await winners.readLuckyStats(created.id)).wins).toBe(1);
    // 모든 이벤트 당첨자 목록에도 이벤트 이름과 함께 나온다
    const all = await winners.listLuckyWinners(null, { page: 1 });
    expect(all.winners.find(({ id }) => id === scratch.id)?.event).toMatchObject({ id: created.id, audience: "CUSTOMER" });
    expect(await winners.updateLuckyDelivery(created.id + 1, scratch.id, adminId, { status: "SENT", memo: null })).toEqual({
      ok: false,
      reason: "NOT_FOUND",
    });
    await prisma.luckyScratch.deleteMany({ where: { valetSessionId: session.id } });
    await prisma.valetSession.delete({ where: { id: session.id } });
  });
});
