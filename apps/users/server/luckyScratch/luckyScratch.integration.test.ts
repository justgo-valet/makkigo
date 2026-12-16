import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { connectTestDatabase, uniqueSuffix } from "@/test/testDatabase";

import type { findTicketScratches as FindTicketScratches } from "./findTicketScratches";
import type { getCurrentLuckyEvent as GetCurrentLuckyEvent } from "./getCurrentLuckyEvent";
import type {
  confirmLuckyWinPhone as ConfirmLuckyWinPhone,
  getLuckyWins as GetLuckyWins,
} from "./luckyWins";
import type { scratchTicket as ScratchTicket } from "./scratchTicket";
import type { PrismaClient, ValetSessionStatus } from "database";

let prisma: PrismaClient;
let scratchTicket: typeof ScratchTicket;
let findTicketScratches: typeof FindTicketScratches;
let getCurrentLuckyEvent: typeof GetCurrentLuckyEvent;
let luckyWins: {
  getLuckyWins: typeof GetLuckyWins;
  confirmLuckyWinPhone: typeof ConfirmLuckyWinPhone;
};

const ids = {
  admin: 0,
  ticket: 0,
  version: 0,
  event: 0,
  merchants: [] as number[],
  users: [] as number[],
  sessions: [] as number[],
};
let merchantIn = 0;
let merchantIn2 = 0;
let merchantOut = 0;

// 한국 시간 2031.03.01 0시 ~ 2031.03.31 0시. 다른 테스트와 겹치지 않는 먼 날짜
const STARTS_AT = new Date("2031-02-28T15:00:00.000Z");
const ENDS_AT = new Date("2031-03-30T15:00:00.000Z");
const NOW = new Date("2031-03-10T03:00:00.000Z");
const kst = (local: string) => new Date(`${local}+09:00`);

// 결과용 난수(0 ~ 999,999)만 정하고 그림용 난수는 0
const roll = (value: number) => (max: number) => (max === 1_000_000 ? value : 0);

const createUser = async () => {
  const user = await prisma.user.create({ data: {}, select: { id: true } });
  ids.users.push(user.id);
  return user.id;
};

const createSession = async (input: {
  userId: number | null;
  merchantId: number;
  parkedAt: Date | null;
  status?: ValetSessionStatus;
  ticket?: boolean;
}) => {
  const session = await prisma.valetSession.create({
    data: {
      userId: input.userId,
      merchantId: input.merchantId,
      ticketVersionId: input.ticket === false ? null : ids.version,
      plateNumber: `12가${Math.floor(Math.random() * 9000) + 1000}`,
      status: input.status ?? "PARKED",
      parkedAt: input.parkedAt,
    },
    select: { id: true },
  });
  ids.sessions.push(session.id);
  return session.id;
};

const setPrizes = async (
  prizes: { name: string; probabilityPpm: number; totalQuantity: number; dailyQuantity?: number }[],
  event: { retryProbabilityPpm?: number; maxRetries?: number } = {},
) => {
  await prisma.luckyScratch.deleteMany({ where: { eventId: ids.event } });
  await prisma.luckyPrize.deleteMany({ where: { eventId: ids.event } });
  await prisma.luckyEvent.update({
    where: { id: ids.event },
    data: {
      retryProbabilityPpm: event.retryProbabilityPpm ?? 0,
      maxRetries: event.maxRetries ?? 3,
    },
  });
  return Promise.all(
    prizes.map((prize, index) =>
      prisma.luckyPrize.create({
        data: {
          eventId: ids.event,
          name: prize.name,
          imageKey: `merchants/final/lucky/${ids.event}/${index}.webp`,
          valueWon: 23_000,
          totalQuantity: prize.totalQuantity,
          dailyQuantity: prize.dailyQuantity ?? null,
          probabilityPpm: prize.probabilityPpm,
          displayOrder: index,
        },
        select: { id: true },
      }),
    ),
  );
};

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ scratchTicket } = await import("./scratchTicket"));
  ({ findTicketScratches } = await import("./findTicketScratches"));
  ({ getCurrentLuckyEvent } = await import("./getCurrentLuckyEvent"));
  luckyWins = await import("./luckyWins");

  const suffix = uniqueSuffix();
  ids.admin = (
    await prisma.admin.create({
      data: { loginId: `lucky-users-${suffix}`, passwordHash: "x", name: "테스트" },
    })
  ).id;
  const merchants = await Promise.all(
    ["대상 스토어", "대상 스토어 2", "대상 아닌 스토어"].map((name) =>
      prisma.merchant.create({
        data: { name: `${name} ${suffix}`, address: "서울" },
        select: { id: true },
      }),
    ),
  );
  ids.merchants = merchants.map(({ id }) => id);
  [merchantIn, merchantIn2, merchantOut] = ids.merchants as [number, number, number];
  const ticket = await prisma.ticket.create({
    data: {
      merchantId: merchantIn,
      versions: {
        create: [
          { design: { version: 1, shape: "ROUND_RECT", backgroundColor: "#111111", layers: [] } },
        ],
      },
    },
    select: { id: true, versions: { select: { id: true } } },
  });
  ids.ticket = ticket.id;
  ids.version = ticket.versions[0]!.id;
  ids.event = (
    await prisma.luckyEvent.create({
      data: {
        audience: "CUSTOMER",
        title: "행운 스크래치 통합 테스트",
        startsAt: STARTS_AT,
        endsAt: ENDS_AT,
        merchantScope: "SELECTED",
        merchants: { create: [{ merchantId: merchantIn }, { merchantId: merchantIn2 }] },
        rulesText: "기간: {기간}\n{대상 스토어}에서 받은 티켓",
        createdByAdminId: ids.admin,
      },
    })
  ).id;
});

beforeEach(async () => {
  await prisma.luckyScratch.deleteMany({ where: { eventId: ids.event } });
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.luckyScratch.deleteMany({ where: { eventId: ids.event } });
  await prisma.luckyEvent.deleteMany({ where: { id: ids.event } });
  await prisma.valetSession.deleteMany({ where: { id: { in: ids.sessions } } });
  await prisma.ticket.deleteMany({ where: { id: ids.ticket } });
  await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
  await prisma.merchant.deleteMany({ where: { id: { in: ids.merchants } } });
  await prisma.admin.deleteMany({ where: { id: ids.admin } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("행운 스크래치(고객) 통합", () => {
  it("이벤트 시작 전에 주차한 이용 중 티켓은 칸 대신 안내 표시(대상 아닌 스토어 · 지난 티켓은 표시 안 함)", async () => {
    await setPrizes([{ name: "치킨", probabilityPpm: 0, totalQuantity: 10 }]);
    const { getTickets } = await import("@/server/valet/getTickets");
    const before = await createUser();
    await createSession({
      userId: before,
      merchantId: merchantIn,
      parkedAt: kst("2031-02-28T23:00:00"),
    });
    const inside = await createUser();
    await createSession({
      userId: inside,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-10T09:00:00"),
    });
    const outside = await createUser();
    await createSession({
      userId: outside,
      merchantId: merchantOut,
      parkedAt: kst("2031-02-28T23:00:00"),
    });

    const beforeTickets = await getTickets(before, NOW);
    expect(beforeTickets.current?.scratch.status).toBe("NONE");
    expect(beforeTickets.current?.parkedBeforeLuckyEvent).toBe(true);
    const insideTickets = await getTickets(inside, NOW);
    expect(insideTickets.current?.scratch.status).toBe("READY");
    expect(insideTickets.current?.parkedBeforeLuckyEvent).toBe(false);
    expect((await getTickets(outside, NOW)).current?.parkedBeforeLuckyEvent).toBe(false);
  });

  it("자격: 대상 스토어 · 기간 안 · 티켓 있음 · 그날 그 스토어 첫 세션만", async () => {
    await setPrizes([{ name: "치킨", probabilityPpm: 0, totalQuantity: 10 }]);
    const userId = await createUser();
    const otherUserId = await createUser();
    const cancelled = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-05T08:00:00"),
      status: "CANCELLED",
    });
    const first = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-05T09:00:00"),
    });
    const second = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-05T20:00:00"),
    });
    const nextDay = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-06T00:10:00"),
    });
    const otherMerchant = await createSession({
      userId,
      merchantId: merchantIn2,
      parkedAt: kst("2031-03-05T21:00:00"),
    });
    const notInScope = await createSession({
      userId,
      merchantId: merchantOut,
      parkedAt: kst("2031-03-05T09:00:00"),
    });
    const beforeEvent = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-02-28T23:59:00"),
    });
    const ticketless = await createSession({
      userId,
      merchantId: merchantIn2,
      parkedAt: kst("2031-03-07T09:00:00"),
      ticket: false,
    });
    const arriving = await createSession({
      userId,
      merchantId: merchantIn2,
      parkedAt: null,
      status: "ARRIVING",
    });
    const guest = await createSession({
      userId: null,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-08T09:00:00"),
    });
    const othersTicket = await createSession({
      userId: otherUserId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-05T07:00:00"),
    });

    const sessions = await prisma.valetSession.findMany({
      where: { userId },
      select: { id: true, merchantId: true, parkedAt: true, status: true },
    });
    const states = await findTicketScratches(userId, sessions, NOW);
    expect([...states.keys()].sort((a, b) => a - b)).toEqual(
      [first, nextDay, otherMerchant, ticketless].sort((a, b) => a - b),
    );
    expect(states.get(first)?.scratch).toMatchObject({
      status: "READY",
      canScratch: true,
      nextAttempt: 1,
    });

    const scratch = (sessionId: number) =>
      scratchTicket(userId, sessionId, 1, { now: NOW, rand: roll(999_999) });
    await expect(scratch(first)).resolves.toMatchObject({ ok: true });
    await expect(scratch(ticketless)).resolves.toMatchObject({ ok: true });
    for (const sessionId of [cancelled, second, notInScope, beforeEvent, arriving]) {
      await expect(scratch(sessionId)).resolves.toEqual({ ok: false, reason: "NOT_ELIGIBLE" });
    }
    await expect(scratch(guest)).resolves.toEqual({ ok: false, reason: "SESSION_NOT_FOUND" });
    await expect(scratch(othersTicket)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
  });

  it("같은 시도를 다시 보내면 기록된 결과를 그대로, 동시에 보내도 기록은 하나", async () => {
    const [prize] = await setPrizes([{ name: "치킨", probabilityPpm: 500_000, totalQuantity: 10 }]);
    const userId = await createUser();
    const sessionId = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T10:00:00"),
    });

    const results = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        scratchTicket(userId, sessionId, 1, {
          now: NOW,
          rand: roll(index % 2 === 0 ? 0 : 999_999),
        }),
      ),
    );
    const scratchIds = new Set(
      results.map((result) => (result.ok ? result.scratch.scratchId : null)),
    );
    expect(scratchIds.size).toBe(1);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(results.filter((result) => result.ok && !result.replay)).toHaveLength(1);
    expect(
      await prisma.luckyScratch.count({ where: { eventId: ids.event, valetSessionId: sessionId } }),
    ).toBe(1);

    const first = results[0]!;
    const replay = await scratchTicket(userId, sessionId, 1, { now: NOW, rand: roll(999_999) });
    expect(replay).toEqual({ ...first, replay: true });
    if (first.ok && first.scratch.outcome === "WIN") {
      expect(first.scratch.prize).toMatchObject({ id: prize!.id, name: "치킨" });
      expect(first.scratch.symbols).toEqual(Array(3).fill(`prize:${prize!.id}`));
    }
  });

  it("한 번 더는 같은 티켓에서 이어지고 max_retries 까지만", async () => {
    await setPrizes([{ name: "치킨", probabilityPpm: 0, totalQuantity: 10 }], {
      retryProbabilityPpm: 1_000_000,
      maxRetries: 2,
    });
    const userId = await createUser();
    const sessionId = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T11:00:00"),
    });
    const scratch = (attempt: number) =>
      scratchTicket(userId, sessionId, attempt, { now: NOW, rand: roll(0) });

    await expect(scratch(2)).resolves.toEqual({ ok: false, reason: "ATTEMPT_MISMATCH" });
    await expect(scratch(1)).resolves.toMatchObject({
      ok: true,
      scratch: {
        attempt: 1,
        outcome: "RETRY",
        symbols: ["retry", "retry", "retry"],
        canRetry: true,
      },
    });
    await expect(scratch(3)).resolves.toEqual({ ok: false, reason: "ATTEMPT_MISMATCH" });
    await expect(scratch(2)).resolves.toMatchObject({ ok: true, scratch: { outcome: "RETRY" } });
    // 세 번째 시도는 한 번 더가 나와도 꽝(한 번 더 2번까지)
    await expect(scratch(3)).resolves.toMatchObject({
      ok: true,
      scratch: { attempt: 3, outcome: "LOSE", canRetry: false },
    });
    await expect(scratch(4)).resolves.toEqual({ ok: false, reason: "RETRY_LIMIT" });

    const state = (await findTicketScratches(userId, [await sessionOf(sessionId)], NOW)).get(
      sessionId,
    );
    expect(state?.scratch).toMatchObject({ status: "DONE", canScratch: false, nextAttempt: null });
    expect(state?.scratch.attempts.map((row) => row.outcome)).toEqual(["RETRY", "RETRY", "LOSE"]);
  });

  it("고른 상품이 다 나갔으면 꽝, 모든 상품이 나갔으면 칸 대신 소진", async () => {
    const [rare] = await setPrizes([
      { name: "타이어", probabilityPpm: 500_000, totalQuantity: 1 },
      { name: "치킨", probabilityPpm: 500_000, totalQuantity: 1 },
    ]);
    const [u1, u2, u3] = [await createUser(), await createUser(), await createUser()];
    const s1 = await createSession({
      userId: u1,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T12:00:00"),
    });
    const s2 = await createSession({
      userId: u2,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T12:00:00"),
    });
    const s3 = await createSession({
      userId: u3,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T12:00:00"),
    });

    await expect(scratchTicket(u1, s1, 1, { now: NOW, rand: roll(0) })).resolves.toMatchObject({
      ok: true,
      scratch: { outcome: "WIN", prizeId: rare!.id },
    });
    const second = await scratchTicket(u2, s2, 1, { now: NOW, rand: roll(0) });
    expect(second).toMatchObject({
      ok: true,
      scratch: { outcome: "LOSE", prizeId: null, prize: null },
    });
    if (second.ok) expect(new Set(second.scratch.symbols).size).toBeGreaterThan(1);

    await expect(
      scratchTicket(u3, s3, 1, { now: NOW, rand: roll(500_000) }),
    ).resolves.toMatchObject({
      ok: true,
      scratch: { outcome: "WIN" },
    });
    const u4 = await createUser();
    const s4 = await createSession({
      userId: u4,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T12:00:00"),
    });
    expect(
      (await findTicketScratches(u4, [await sessionOf(s4)], NOW)).get(s4)?.scratch,
    ).toMatchObject({
      status: "DONE",
      canScratch: false,
      closedReason: "SOLD_OUT",
    });
    await expect(scratchTicket(u4, s4, 1, { now: NOW, rand: roll(0) })).resolves.toEqual({
      ok: false,
      reason: "SOLD_OUT",
    });
  });

  it("하루 수량을 넘겨 당첨되지 않고, 다음 날(한국 시간) 다시 열린다", async () => {
    const [prize] = await setPrizes([
      { name: "치킨", probabilityPpm: 1_000_000, totalQuantity: 100, dailyQuantity: 1 },
    ]);
    const users = [await createUser(), await createUser(), await createUser()];
    const sessions = await Promise.all(
      users.map((userId) =>
        createSession({ userId, merchantId: merchantIn, parkedAt: kst("2031-03-09T13:00:00") }),
      ),
    );
    const day1 = kst("2031-03-09T23:00:00");
    const day2 = kst("2031-03-10T00:30:00");

    const sameDay = await Promise.all(
      [0, 1].map((index) =>
        scratchTicket(users[index]!, sessions[index]!, 1, { now: day1, rand: roll(0) }),
      ),
    );
    expect(
      sameDay.map((result) => (result.ok ? result.scratch.outcome : result.reason)).sort(),
    ).toEqual(["LOSE", "WIN"]);
    await expect(
      scratchTicket(users[2]!, sessions[2]!, 1, { now: day2, rand: roll(0) }),
    ).resolves.toMatchObject({
      ok: true,
      scratch: { outcome: "WIN", prizeId: prize!.id },
    });
  });

  it("끝난 이벤트에서 긁지 않은 칸은 사라진다", async () => {
    await setPrizes([{ name: "치킨", probabilityPpm: 0, totalQuantity: 10 }]);
    const userId = await createUser();
    const sessionId = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-20T10:00:00"),
    });
    const after = new Date(ENDS_AT.getTime() + 1000);
    expect(
      (await findTicketScratches(userId, [await sessionOf(sessionId)], after)).get(sessionId)
        ?.scratch.status,
    ).toBe("NONE");
    await expect(scratchTicket(userId, sessionId, 1, { now: after })).resolves.toEqual({
      ok: false,
      reason: "EVENT_ENDED",
    });
  });

  it("진행 중 이벤트 · 내 당첨 내역 · 번호 확인", async () => {
    const [prize] = await setPrizes([{ name: "치킨", probabilityPpm: 10_000, totalQuantity: 5 }], {
      retryProbabilityPpm: 50_000,
    });
    const userId = await createUser();
    const strangerId = await createUser();
    const ready = await createSession({
      userId,
      merchantId: merchantIn2,
      parkedAt: kst("2031-03-09T09:00:00"),
    });
    const won = await createSession({
      userId,
      merchantId: merchantIn,
      parkedAt: kst("2031-03-09T09:00:00"),
    });
    const win = await scratchTicket(userId, won, 1, { now: NOW, rand: roll(0) });
    if (!win.ok) throw new Error("expected a win");

    const current = await getCurrentLuckyEvent(userId, NOW);
    expect(current.readySessionIds).toEqual([ready]);
    expect(current.event).toMatchObject({
      id: ids.event,
      merchantScope: "SELECTED",
      retryProbabilityPpm: 50_000,
      rulesText: expect.stringMatching(
        /^기간: 2031\.03\.01 ~ 2031\.03\.30\n대상 스토어 .+, 대상 스토어 .+에서 받은 티켓$/,
      ),
      prizes: [
        {
          id: prize!.id,
          name: "치킨",
          imageUrl: expect.stringContaining(`merchants/final/lucky/${ids.event}/0.webp`),
          valueWon: 23_000,
          totalQuantity: 5,
          remainingQuantity: 4,
          probabilityPpm: 10_000,
        },
      ],
    });
    await expect(getCurrentLuckyEvent(userId, new Date(ENDS_AT.getTime() + 1))).resolves.toEqual({
      event: null,
      readySessionIds: [],
    });

    const wins = await luckyWins.getLuckyWins(userId);
    expect(wins.wins).toEqual([
      expect.objectContaining({
        scratchId: win.scratch.scratchId,
        valetSessionId: won,
        phoneConfirmed: false,
        deliveryStatus: "PENDING",
      }),
    ]);
    await expect(luckyWins.confirmLuckyWinPhone(strangerId, win.scratch.scratchId)).resolves.toBe(
      false,
    );
    await expect(luckyWins.confirmLuckyWinPhone(userId, win.scratch.scratchId)).resolves.toBe(true);
    expect((await luckyWins.getLuckyWins(userId)).wins[0]?.phoneConfirmed).toBe(true);
  });
});

const sessionOf = (id: number) =>
  prisma.valetSession.findUniqueOrThrow({
    where: { id },
    select: { id: true, merchantId: true, parkedAt: true, status: true },
  });
