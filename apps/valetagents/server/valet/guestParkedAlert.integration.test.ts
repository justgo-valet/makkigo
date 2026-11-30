import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type * as Database from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;
const NOW = new Date("2026-12-01T03:00:00.000Z");
const HOUR_MS = 60 * 60 * 1000;
const PARKED_AT = new Date(NOW.getTime() - HOUR_MS);

let db: typeof Database;
let suffix: string;
let staffId: number;
let boothId: number;
let otherBoothId: number;
let merchantId: number;
const merchantIds: number[] = [];
const sessionIds: number[] = [];
let plateCount = 0;

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for guest alert integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const nextPlate = () => `${String(++plateCount).padStart(2, "0")}가${suffix}`;

const createMerchant = async (
  label: string,
  contracts: { boothId: number; status: "APPROVED" | "PENDING" }[],
  deletedAt: Date | null = null,
) => {
  const { id } = await db.prisma.merchant.create({
    data: {
      name: `guest-alert-${label}-${suffix}`,
      address: "서울시 테스트구",
      deletedAt,
      booths: { create: contracts },
    },
    select: { id: true },
  });
  merchantIds.push(id);
  return id;
};

const createSession = async (
  plateNumber: string,
  status: "PARKED" | "PICKUP_REQUESTED" = "PARKED",
  sessionBoothId = boothId,
) => {
  const session = await db.prisma.valetSession.create({
    data: { plateNumber, status, boothId: sessionBoothId, parkedAt: PARKED_AT },
    select: { id: true, boothId: true, plateNumber: true },
  });
  sessionIds.push(session.id);
  return { id: session.id, boothId: sessionBoothId, plateNumber: session.plateNumber };
};

const apply = (
  plateNumber: string,
  at = NOW,
  alertMerchantId = merchantId,
  phone = "01012345678",
) =>
  db.prisma.$transaction(async (tx) => {
    await db.lockPlateNumber(tx, plateNumber);
    return db.createGuestParkedAlert(
      tx,
      { merchantId: alertMerchantId, plateNumber, phone, documentVersion: "2026-12-01" },
      at,
    );
  });

const link = (session: { id: number; boothId: number; plateNumber: string }, at = NOW) =>
  db.prisma.$transaction((tx) => db.linkPendingGuestParkedAlert(tx, session, at));

const claim = (alertId: number) => db.claimGuestParkedAlertSend(db.prisma, alertId, NOW);

const linkedSessionIdOf = async (alertId: number) =>
  (
    await db.prisma.guestParkedAlert.findUniqueOrThrow({
      where: { id: alertId },
      select: { valetSessionId: true },
    })
  ).valetSessionId;

beforeAll(async () => {
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  db = await import("database");

  suffix = String(Date.now()).slice(-4);
  staffId = (
    await db.prisma.staff.create({
      data: { role: "VALET_AGENT", name: `guest-alert-${suffix}` },
      select: { id: true },
    })
  ).id;
  const createBooth = async (label: string) =>
    (
      await db.prisma.booth.create({
        data: {
          creatorId: staffId,
          name: `guest-alert-${label}-${suffix}`,
          address: "서울시 테스트구",
        },
        select: { id: true },
      })
    ).id;
  boothId = await createBooth("booth");
  otherBoothId = await createBooth("other");
  merchantId = await createMerchant("merchant", [{ boothId, status: "APPROVED" }]);
});

afterAll(async () => {
  if (!db) return;
  await db.prisma.guestParkedAlert.deleteMany({ where: { merchantId: { in: merchantIds } } });
  await db.prisma.valetSession.deleteMany({ where: { id: { in: sessionIds } } });
  await db.prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
  await db.prisma.booth.deleteMany({ where: { id: { in: [boothId, otherBoothId] } } });
  await db.prisma.staff.deleteMany({ where: { id: staffId } });
  await db.prisma.$disconnect();
});

describe("guest parked alert database integration", () => {
  it("keeps an application pending for twelve hours while no booth working with the merchant holds the car", async () => {
    const plateNumber = nextPlate();
    await createSession(plateNumber, "PARKED", otherBoothId);

    const applied = await apply(plateNumber);

    expect(applied).toEqual({ alertId: expect.any(Number), linkedSessionId: null, sendNow: false });
    await expect(
      db.prisma.guestParkedAlert.findUniqueOrThrow({ where: { id: applied.alertId } }),
    ).resolves.toMatchObject({
      merchantId,
      plateNumber,
      phone: "01012345678",
      documentVersion: "2026-12-01",
      agreedAt: NOW,
      expiresAt: new Date(NOW.getTime() + db.GUEST_PARKED_ALERT_TTL_MS),
      valetSessionId: null,
      sendClaimedAt: null,
    });
    expect(db.GUEST_PARKED_ALERT_TTL_MS).toBe(12 * HOUR_MS);
  });

  it("links only the newest live application from a merchant contracted with the parking booth", async () => {
    const plateNumber = nextPlate();
    const older = await apply(plateNumber, new Date(NOW.getTime() - 2 * HOUR_MS));
    const newer = await apply(plateNumber, new Date(NOW.getTime() - HOUR_MS));
    const session = await createSession(plateNumber);

    await expect(link(session)).resolves.toEqual({ alertId: newer.alertId, merchantId });
    expect(await linkedSessionIdOf(newer.alertId)).toBe(session.id);
    expect(await linkedSessionIdOf(older.alertId)).toBeNull();
  });

  it("does not link expired applications or merchants that are deleted or not contracted with the booth", async () => {
    const plateNumber = nextPlate();
    const uncontracted = await createMerchant("uncontracted", [
      { boothId: otherBoothId, status: "APPROVED" },
    ]);
    const pending = await createMerchant("pending", [{ boothId, status: "PENDING" }]);
    const deleted = await createMerchant("deleted", [{ boothId, status: "APPROVED" }], NOW);

    const applications = await Promise.all([
      apply(plateNumber, new Date(NOW.getTime() - db.GUEST_PARKED_ALERT_TTL_MS)),
      apply(plateNumber, NOW, uncontracted),
      apply(plateNumber, NOW, pending),
      apply(plateNumber, NOW, deleted),
    ]);
    const session = await createSession(plateNumber);

    await expect(link(session)).resolves.toBeNull();
    for (const { alertId } of applications) {
      expect(await linkedSessionIdOf(alertId)).toBeNull();
    }
  });

  it("links an application to a parked car right away and replaces an unsent earlier one", async () => {
    const plateNumber = nextPlate();
    const session = await createSession(plateNumber);

    const first = await apply(plateNumber);
    const second = await apply(
      plateNumber,
      new Date(NOW.getTime() + 1000),
      merchantId,
      "01087654321",
    );

    expect(first).toEqual({
      alertId: expect.any(Number),
      linkedSessionId: session.id,
      sendNow: true,
    });
    expect(second).toEqual({
      alertId: expect.any(Number),
      linkedSessionId: session.id,
      sendNow: true,
    });
    expect(await linkedSessionIdOf(first.alertId)).toBeNull();
    expect(await linkedSessionIdOf(second.alertId)).toBe(session.id);
  });

  it("only stores an application once pickup is requested or the alert was already sent", async () => {
    const requestedPlate = nextPlate();
    const requested = await createSession(requestedPlate, "PICKUP_REQUESTED");
    await expect(apply(requestedPlate)).resolves.toEqual({
      alertId: expect.any(Number),
      linkedSessionId: requested.id,
      sendNow: false,
    });

    const sentPlate = nextPlate();
    const parked = await createSession(sentPlate);
    const sent = await apply(sentPlate);
    expect(await claim(sent.alertId)).not.toBeNull();

    const late = await apply(sentPlate);

    expect(late).toEqual({ alertId: expect.any(Number), linkedSessionId: null, sendNow: false });
    expect(await linkedSessionIdOf(sent.alertId)).toBe(parked.id);
  });

  it("claims a send once across concurrent attempts and records the result", async () => {
    const plateNumber = nextPlate();
    const session = await createSession(plateNumber);
    const { alertId } = await apply(plateNumber);

    const claims = await Promise.all(Array.from({ length: 5 }, () => claim(alertId)));

    expect(claims.filter((claimed) => claimed !== null)).toEqual([
      {
        alertId,
        valetSessionId: session.id,
        phone: "01012345678",
        plateNumber,
        merchantId,
        merchantName: `guest-alert-merchant-${suffix}`,
        parkedAt: PARKED_AT,
      },
    ]);

    await db.recordGuestParkedAlertResult(db.prisma, alertId, {
      channel: "SMS",
      sendResult: "fallback",
    });
    await expect(
      db.prisma.guestParkedAlert.findUniqueOrThrow({ where: { id: alertId } }),
    ).resolves.toMatchObject({ sendClaimedAt: NOW, channel: "SMS", sendResult: "fallback" });
  });

  it("refuses to claim when the phone, session, plate or merchant contract no longer holds", async () => {
    const revocable = await createMerchant("revocable", [{ boothId, status: "APPROVED" }]);
    const prepare = async (alertMerchantId = merchantId) => {
      const plateNumber = nextPlate();
      const session = await createSession(plateNumber);
      const { alertId } = await apply(plateNumber, NOW, alertMerchantId);
      return { alertId, sessionId: session.id };
    };

    const unlinked = await apply(nextPlate());
    const purged = await prepare();
    await db.prisma.guestParkedAlert.update({
      where: { id: purged.alertId },
      data: { phone: null },
    });
    const pickedUp = await prepare();
    await db.prisma.valetSession.update({
      where: { id: pickedUp.sessionId },
      data: { status: "PICKUP_REQUESTED" },
    });
    const replated = await prepare();
    await db.prisma.valetSession.update({
      where: { id: replated.sessionId },
      data: { plateNumber: nextPlate() },
    });
    const revoked = await prepare(revocable);
    await db.prisma.boothMerchant.update({
      where: { boothId_merchantId: { boothId, merchantId: revocable } },
      data: { status: "PENDING" },
    });

    const linked = [purged, pickedUp, replated, revoked].map(({ alertId }) => alertId);
    for (const alertId of [unlinked.alertId, ...linked]) {
      await expect(claim(alertId)).resolves.toBeNull();
    }
    await expect(
      db.prisma.guestParkedAlert.count({
        where: { id: { in: linked }, sendClaimedAt: { not: null } },
      }),
    ).resolves.toBe(0);
  });
});
