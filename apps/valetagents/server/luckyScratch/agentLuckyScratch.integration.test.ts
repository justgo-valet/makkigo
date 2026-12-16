import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectTestDatabase, uniqueSuffix } from "@/test/testDatabase";

import type { getCurrentLuckyEvent as GetCurrentLuckyEvent } from "./getCurrentLuckyEvent";
import type { listLuckyTickets as ListLuckyTickets } from "./listLuckyTickets";
import type { listLuckyWins as ListLuckyWins } from "./listLuckyWins";
import type { scratchAgentTicket as ScratchAgentTicket } from "./scratchAgentTicket";
import type { PrismaClient } from "database";

// 이벤트 기간은 다른 데이터와 겹치지 않게 먼 미래로 두고, 대상 업체는 이 테스트 업체만 고른다
let prisma: PrismaClient;
let scratchAgentTicket: typeof ScratchAgentTicket;
let listLuckyTickets: typeof ListLuckyTickets;
let listLuckyWins: typeof ListLuckyWins;
let getCurrentLuckyEvent: typeof GetCurrentLuckyEvent;
let drawLuckyScratch: typeof import("database").drawLuckyScratch;

const IMAGE_BASE_URL = "https://images.example.com/";
const ids = {
  admin: 0,
  merchant: 0,
  ticketVersion: 0,
  staff: [] as number[],
  users: [] as number[],
  sessions: [] as number[],
  events: [] as number[],
};
const lose = (max: number) => max - 1;
let windowYear = 2040;

const design = { version: 1 as const, shape: "RECTANGLE" as const, backgroundColor: "#123456", layers: [] };

const createStaff = async () => {
  const { id } = await prisma.staff.create({ data: { role: "VALET_AGENT" }, select: { id: true } });
  ids.staff.push(id);
  return id;
};

// 이벤트마다 다른 해(年)를 써서 테스트끼리 섞이지 않게 한다
const createEvent = async (
  overrides: {
    audience?: "CUSTOMER" | "AGENT";
    dailyLimitPerPerson?: number | null;
    retryProbabilityPpm?: number;
    prizes?: { name: string; probabilityPpm: number; totalQuantity: number }[];
    startsAt?: Date;
    endsAt?: Date;
  } = {},
) => {
  windowYear += 1;
  const event = await prisma.luckyEvent.create({
    data: {
      audience: overrides.audience ?? "AGENT",
      title: `기사 이벤트 ${windowYear}`,
      startsAt: overrides.startsAt ?? new Date(`${windowYear}-01-01T00:00:00.000Z`),
      endsAt: overrides.endsAt ?? new Date(`${windowYear}-12-31T00:00:00.000Z`),
      merchantScope: "SELECTED",
      retryProbabilityPpm: overrides.retryProbabilityPpm ?? 0,
      maxRetries: 3,
      dailyLimitPerPerson: overrides.dailyLimitPerPerson === undefined ? null : overrides.dailyLimitPerPerson,
      rulesText: "기간: {기간}\n{대상 스토어}에서 하루 {하루 장수}장",
      createdByAdminId: ids.admin,
      merchants: { create: [{ merchantId: ids.merchant }] },
      prizes: {
        create: (overrides.prizes ?? []).map((prize, index) => ({
          ...prize,
          imageKey: `merchants/final/lucky/test/${index}.png`,
          valueWon: 10_000,
          displayOrder: index,
        })),
      },
    },
    select: { id: true, startsAt: true },
  });
  ids.events.push(event.id);
  return { id: event.id, parkedAt: new Date(event.startsAt.getTime() + 60 * 60 * 1000) };
};

const createSession = async (data: {
  parkedById: number | null;
  parkedAt: Date | null;
  status?: "ARRIVING" | "PARKED" | "COMPLETED" | "CANCELLED";
  userId?: number | null;
  ticketVersionId?: number | null;
}) => {
  const { id } = await prisma.valetSession.create({
    data: {
      plateNumber: `12가${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`,
      merchantId: ids.merchant,
      status: data.status ?? "PARKED",
      parkedById: data.parkedById,
      parkedAt: data.parkedAt,
      userId: data.userId ?? null,
      ticketVersionId: data.ticketVersionId === undefined ? ids.ticketVersion : data.ticketVersionId,
      ticketNumber: 7,
    },
    select: { id: true },
  });
  ids.sessions.push(id);
  return id;
};

const scratch = (staffId: number, valetSessionId: number, attempt: number, now: Date, rand = lose) =>
  scratchAgentTicket({ staffId, valetSessionId, attempt, imageBaseUrl: IMAGE_BASE_URL }, { now, rand });

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ scratchAgentTicket } = await import("./scratchAgentTicket"));
  ({ listLuckyTickets } = await import("./listLuckyTickets"));
  ({ listLuckyWins } = await import("./listLuckyWins"));
  ({ getCurrentLuckyEvent } = await import("./getCurrentLuckyEvent"));
  ({ drawLuckyScratch } = await import("database"));

  const suffix = uniqueSuffix();
  ids.admin = (
    await prisma.admin.create({
      data: { loginId: `lucky-agent-${suffix}`, passwordHash: "x", name: "테스트" },
      select: { id: true },
    })
  ).id;
  ids.merchant = (
    await prisma.merchant.create({
      data: { name: `lucky-agent-${suffix}`, address: "서울시 테스트구" },
      select: { id: true },
    })
  ).id;
  const ticket = await prisma.ticket.create({
    data: { merchantId: ids.merchant, versions: { create: [{ design }] } },
    select: { versions: { select: { id: true } } },
  });
  ids.ticketVersion = ticket.versions[0]!.id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.luckyScratch.deleteMany({ where: { eventId: { in: ids.events } } });
  await prisma.luckyEvent.deleteMany({ where: { id: { in: ids.events } } });
  await prisma.valetSession.deleteMany({ where: { id: { in: ids.sessions } } });
  await prisma.merchant.deleteMany({ where: { id: ids.merchant } });
  await prisma.staff.deleteMany({ where: { id: { in: ids.staff } } });
  await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
  await prisma.admin.deleteMany({ where: { id: ids.admin } });
  await prisma.$disconnect();
});

describe("agent lucky scratch integration", () => {
  it("lets only the staff who parked the car scratch, and only after parking", async () => {
    const event = await createEvent();
    const [parker, other] = [await createStaff(), await createStaff()];
    const now = event.parkedAt;
    const parked = await createSession({ parkedById: parker, parkedAt: event.parkedAt });
    const arriving = await createSession({ parkedById: null, parkedAt: null, status: "ARRIVING", ticketVersionId: null });
    const cancelled = await createSession({ parkedById: parker, parkedAt: event.parkedAt, status: "CANCELLED" });

    await expect(scratch(other, parked, 1, now)).resolves.toEqual({ ok: false, reason: "SESSION_NOT_FOUND" });
    await expect(scratch(parker, arriving, 1, now)).resolves.toEqual({ ok: false, reason: "SESSION_NOT_FOUND" });
    await expect(scratch(parker, cancelled, 1, now)).resolves.toEqual({ ok: false, reason: "NOT_ELIGIBLE" });
    await expect(scratch(parker, 2_000_000_000, 1, now)).resolves.toEqual({ ok: false, reason: "SESSION_NOT_FOUND" });

    const result = await scratch(parker, parked, 1, now);
    expect(result).toMatchObject({ ok: true, result: { attempt: 1, outcome: "LOSE", canRetry: false } });
    const saved = await prisma.luckyScratch.findMany({ where: { valetSessionId: parked } });
    expect(saved).toEqual([expect.objectContaining({ eventId: event.id, staffId: parker, userId: null })]);
  });

  it("does not open a scratch outside an agent event", async () => {
    const event = await createEvent();
    const staffId = await createStaff();
    const before = await createSession({ parkedById: staffId, parkedAt: new Date(event.parkedAt.getTime() - 7_200_000) });
    await expect(scratch(staffId, before, 1, event.parkedAt)).resolves.toEqual({ ok: false, reason: "NOT_ELIGIBLE" });

    // 진행 중 이벤트가 주차 뒤에 시작된 티켓은 "시작 전 주차" 로 알려 준다
    const tickets = await listLuckyTickets(staffId, IMAGE_BASE_URL, event.parkedAt);
    expect(tickets.items.find((ticket) => ticket.sessionId === before)).toMatchObject({ scratch: null, parkedBeforeEvent: true });
  });

  it("allows a guest customer's ticket", async () => {
    const event = await createEvent({ prizes: [{ name: "커피", probabilityPpm: 1_000_000, totalQuantity: 5 }] });
    const staffId = await createStaff();
    const guest = await createSession({ parkedById: staffId, parkedAt: event.parkedAt, userId: null });

    const result = await scratch(staffId, guest, 1, event.parkedAt);
    expect(result).toMatchObject({
      ok: true,
      result: { outcome: "WIN", prize: { name: "커피", imageUrl: `${IMAGE_BASE_URL}merchants/final/lucky/test/0.png` } },
    });
  });

  it("lists and scratches a ticket from a store without a ticket design", async () => {
    const event = await createEvent();
    const staffId = await createStaff();
    const plain = await createSession({ parkedById: staffId, parkedAt: event.parkedAt, ticketVersionId: null });

    const tickets = await listLuckyTickets(staffId, IMAGE_BASE_URL, event.parkedAt);
    expect(tickets.items.find((ticket) => ticket.sessionId === plain)?.design.layers).toHaveLength(2);
    await expect(scratch(staffId, plain, 1, event.parkedAt)).resolves.toMatchObject({ ok: true });
  });

  it("enforces the per-person daily limit and frees it the next day", async () => {
    const event = await createEvent({ dailyLimitPerPerson: 2 });
    const staffId = await createStaff();
    const sessions = [
      await createSession({ parkedById: staffId, parkedAt: event.parkedAt }),
      await createSession({ parkedById: staffId, parkedAt: event.parkedAt }),
      await createSession({ parkedById: staffId, parkedAt: event.parkedAt }),
    ];
    const now = event.parkedAt;

    expect((await scratch(staffId, sessions[0]!, 1, now)).ok).toBe(true);
    expect((await scratch(staffId, sessions[1]!, 1, now)).ok).toBe(true);
    await expect(scratch(staffId, sessions[2]!, 1, now)).resolves.toEqual({ ok: false, reason: "DAILY_LIMIT" });

    const tickets = await listLuckyTickets(staffId, IMAGE_BASE_URL, now);
    const limited = tickets.items.find((ticket) => ticket.sessionId === sessions[2]);
    expect(limited?.scratch).toMatchObject({ status: "LIMIT", canScratch: false });

    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    expect((await scratch(staffId, sessions[2]!, 1, tomorrow)).ok).toBe(true);
  });

  it("replays the same attempt without recording it twice", async () => {
    const event = await createEvent();
    const staffId = await createStaff();
    const sessionId = await createSession({ parkedById: staffId, parkedAt: event.parkedAt });

    const results = await Promise.all([1, 2, 3].map(() => scratch(staffId, sessionId, 1, event.parkedAt)));
    const scratchIds = results.map((result) => (result.ok ? result.result.scratchId : null));
    expect(new Set(scratchIds).size).toBe(1);
    expect(scratchIds[0]).not.toBeNull();
    const again = await scratch(staffId, sessionId, 1, event.parkedAt);
    expect(again.ok && again.result.scratchId).toBe(scratchIds[0]);
    await expect(prisma.luckyScratch.count({ where: { valetSessionId: sessionId } })).resolves.toBe(1);
  });

  it("chains retries on the same ticket and rejects attempts that are not open", async () => {
    const event = await createEvent({ retryProbabilityPpm: 1_000_000 });
    const staffId = await createStaff();
    const sessionId = await createSession({ parkedById: staffId, parkedAt: event.parkedAt });

    await expect(scratch(staffId, sessionId, 2, event.parkedAt)).resolves.toEqual({
      ok: false,
      reason: "ATTEMPT_MISMATCH",
    });
    const first = await scratch(staffId, sessionId, 1, event.parkedAt);
    expect(first).toMatchObject({ ok: true, result: { outcome: "RETRY", canRetry: true } });
    const second = await scratch(staffId, sessionId, 2, event.parkedAt);
    expect(second).toMatchObject({ ok: true, result: { attempt: 2, outcome: "RETRY" } });
  });

  it("rejects a scratch after the event ended", async () => {
    const event = await createEvent();
    const staffId = await createStaff();
    const sessionId = await createSession({ parkedById: staffId, parkedAt: event.parkedAt });
    const afterEnd = new Date(`${windowYear + 1}-01-01T00:00:00.000Z`);
    await expect(scratch(staffId, sessionId, 1, afterEnd)).resolves.toEqual({ ok: false, reason: "EVENT_ENDED" });
  });

  it("keeps customer and agent events independent on the same ticket", async () => {
    windowYear += 1;
    const startsAt = new Date(`${windowYear}-03-01T00:00:00.000Z`);
    const endsAt = new Date(`${windowYear}-04-01T00:00:00.000Z`);
    const customerEvent = await createEvent({ audience: "CUSTOMER", startsAt, endsAt });
    const agentEvent = await createEvent({
      startsAt,
      endsAt,
      prizes: [{ name: "기사 상품", probabilityPpm: 1_000_000, totalQuantity: 1 }],
    });
    const staffId = await createStaff();
    const { id: userId } = await prisma.user.create({ data: {}, select: { id: true } });
    ids.users.push(userId);
    const parkedAt = agentEvent.parkedAt;
    const sessionId = await createSession({ parkedById: staffId, parkedAt, userId });

    const customer = await drawLuckyScratch(
      prisma,
      { eventId: customerEvent.id, valetSessionId: sessionId, attempt: 1, actor: { audience: "CUSTOMER", userId } },
      { now: parkedAt, rand: lose },
    );
    expect(customer).toMatchObject({ ok: true, scratch: { outcome: "LOSE" } });

    const agent = await scratch(staffId, sessionId, 1, parkedAt);
    expect(agent).toMatchObject({ ok: true, result: { outcome: "WIN", prize: { name: "기사 상품" } } });

    // 기사는 고객 이벤트로 긁을 수 없다
    const guestSession = await createSession({ parkedById: staffId, parkedAt });
    await expect(
      drawLuckyScratch(
        prisma,
        { eventId: customerEvent.id, valetSessionId: guestSession, attempt: 1, actor: { audience: "AGENT", staffId } },
        { now: parkedAt },
      ),
    ).resolves.toEqual({ ok: false, reason: "EVENT_NOT_FOUND" });
    const rows = await prisma.luckyScratch.findMany({
      where: { valetSessionId: sessionId },
      orderBy: { eventId: "asc" },
      select: { eventId: true, userId: true, staffId: true, outcome: true },
    });
    expect(rows).toEqual([
      { eventId: customerEvent.id, userId, staffId: null, outcome: "LOSE" },
      { eventId: agentEvent.id, userId: null, staffId, outcome: "WIN" },
    ]);

    const tickets = await listLuckyTickets(staffId, IMAGE_BASE_URL, parkedAt);
    expect(tickets.items.find((ticket) => ticket.sessionId === sessionId)).toMatchObject({
      plateNumber: expect.any(String),
      ticketNumber: 7,
      design: { backgroundColor: "#123456" },
      scratch: { eventId: agentEvent.id, status: "DONE", results: [{ attempt: 1, outcome: "WIN" }] },
    });
    expect(tickets.events.map(({ id }) => id)).toEqual([agentEvent.id]);

    // 상품이 다 나가면 새 티켓에는 소진 표시
    const next = guestSession;
    const afterSoldOut = await listLuckyTickets(staffId, IMAGE_BASE_URL, parkedAt);
    expect(afterSoldOut.items.find((ticket) => ticket.sessionId === next)?.scratch).toMatchObject({
      status: "CLOSED",
      closedReason: "SOLD_OUT",
    });
    await expect(scratch(staffId, next, 1, parkedAt)).resolves.toEqual({ ok: false, reason: "SOLD_OUT" });

    const wins = await listLuckyWins(staffId, IMAGE_BASE_URL);
    expect(wins).toMatchObject({
      phone: null,
      items: [{ prize: { name: "기사 상품" }, deliveryStatus: "PENDING", session: { id: sessionId, status: "PARKED" } }],
    });

    const current = await getCurrentLuckyEvent(staffId, IMAGE_BASE_URL, parkedAt);
    expect(current.event).toMatchObject({
      id: agentEvent.id,
      todayUsed: 1,
      prizes: [{ name: "기사 상품", totalQuantity: 1, remainingQuantity: 0 }],
    });
  });
});
