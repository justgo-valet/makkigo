import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type * as GuestValet from "./guestValet";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;
const NOW = new Date("2026-11-11T05:00:00.000Z");

let prisma: PrismaClient;
let guest: typeof GuestValet;
let suffix: string;
let staffId: number;
let otherStaffId: number;
let boothId: number;
let otherBoothId: number;
let merchantId: number;
let otherMerchantId: number;
const sessionIds: number[] = [];

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for guest valet integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const design = (backgroundColor: string) => ({
  version: 1 as const,
  shape: "RECTANGLE" as const,
  backgroundColor,
  layers: [],
});

const plate = (prefix: string) => `${prefix}${suffix.slice(-4)}`;

const park = async (
  plateNumber: string,
  data: { boothId: number; merchantId: number; parkedById: number },
) => {
  const session = await prisma.valetSession.create({
    data: {
      plateNumber,
      status: "PARKED",
      parkedAt: new Date("2026-11-11T03:00:00.000Z"),
      ...data,
    },
    select: { id: true },
  });
  sessionIds.push(session.id);
  return session.id;
};

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  guest = await import("./guestValet");

  suffix = `${Date.now()}`.padStart(4, "0");
  const createStaff = async (label: string) =>
    (
      await prisma.staff.create({
        data: {
          role: "VALET_AGENT",
          name: `guest-${label}-${suffix}`,
          feePolicies: {
            create: {
              baseMinutes: 60,
              baseFee: 10_000,
              extraUnitMinutes: 30,
              extraUnitFee: 2_000,
              effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
            },
          },
        },
        select: { id: true },
      })
    ).id;
  staffId = await createStaff("staff");
  otherStaffId = await createStaff("other");
  const createMerchant = async (label: string, agentId: number, backgroundColor: string) =>
    prisma.merchant.create({
      data: {
        name: `guest-${label}-${suffix}`,
        address: "서울시 테스트구",
        booth: {
          create: {
            agents: { create: { staffId: agentId } },
          },
        },
        tickets: { create: { versions: { create: [{ design: design(backgroundColor) }] } } },
      },
      select: { id: true, booth: { select: { id: true } } },
    });
  const merchant = await createMerchant("merchant", staffId, "#111111");
  const otherMerchant = await createMerchant("other", otherStaffId, "#222222");
  merchantId = merchant.id;
  otherMerchantId = otherMerchant.id;
  boothId = merchant.booth!.id;
  otherBoothId = otherMerchant.booth!.id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { id: { in: sessionIds } } });
  await prisma.merchant.deleteMany({ where: { id: { in: [merchantId, otherMerchantId] } } });
  await prisma.staff.deleteMany({ where: { id: { in: [staffId, otherStaffId] } } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("guest valet integration", () => {
  it("tells a guest about a customer lucky scratch running at the merchant", async () => {
    const admin = await prisma.admin.create({
      data: { loginId: `guest-lucky-${suffix}`, passwordHash: "x", name: "테스트" },
    });
    const endsAt = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
    const event = (audience: "CUSTOMER" | "AGENT") =>
      prisma.luckyEvent.create({
        data: {
          audience,
          title: "비회원 안내 테스트",
          startsAt: new Date(NOW.getTime() - 60 * 60 * 1000),
          endsAt,
          merchantScope: "SELECTED",
          merchants: { create: [{ merchantId }] },
          rulesText: "x",
          createdByAdminId: admin.id,
        },
      });
    try {
      await event("AGENT");
      await expect(guest.getGuestLuckyEvent(merchantId, NOW)).resolves.toBeNull();
      await event("CUSTOMER");
      await expect(guest.getGuestLuckyEvent(merchantId, NOW)).resolves.toEqual({ endsAt });
      await expect(guest.getGuestLuckyEvent(otherMerchantId, NOW)).resolves.toBeNull();
      await expect(guest.getGuestLuckyEvent(merchantId, endsAt)).resolves.toBeNull();
    } finally {
      await prisma.luckyEvent.deleteMany({ where: { createdByAdminId: admin.id } });
      await prisma.admin.delete({ where: { id: admin.id } });
    }
  });

  it("shows a merchant only while it has an active agent, with its newest ticket", async () => {
    await expect(guest.getGuestMerchant(merchantId)).resolves.toMatchObject({
      merchant: { id: merchantId },
      ticket: design("#111111"),
    });
    await prisma.boothAgent.updateMany({
      where: { boothId: otherBoothId },
      data: { blockedAt: NOW },
    });
    await expect(guest.getGuestMerchant(otherMerchantId)).resolves.toBeNull();
    await prisma.boothAgent.updateMany({
      where: { boothId: otherBoothId },
      data: { blockedAt: null },
    });
  });

  it("finds a car only in the merchant's sessions", async () => {
    await park(plate("11가"), { boothId, merchantId, parkedById: staffId });
    await park(plate("22가"), {
      boothId: otherBoothId,
      merchantId: otherMerchantId,
      parkedById: otherStaffId,
    });

    await expect(guest.getGuestSession(merchantId, plate("11가"), NOW)).resolves.toMatchObject({
      session: { plateNumber: plate("11가"), status: "PARKED" },
      ticket: design("#111111"),
    });
    await expect(guest.getGuestSession(merchantId, plate("22가"), NOW)).resolves.toBeNull();
    await expect(guest.getGuestSession(merchantId, plate("99가"), NOW)).resolves.toBeNull();
  });

  it("requests pickup once and records consent", async () => {
    const valetSessionId = await park(plate("44가"), { boothId, merchantId, parkedById: staffId });
    const request = () =>
      guest.requestGuestPickup(
        merchantId,
        { plateNumber: plate("44가"), agreed: true, documentVersion: "2026-10-31" },
        NOW,
      );

    await expect(request()).resolves.toMatchObject({ ok: true, valetSessionId });
    await expect(request()).resolves.toEqual({ ok: false, reason: "ALREADY_REQUESTED" });

    const session = await prisma.valetSession.findUniqueOrThrow({
      where: { id: valetSessionId },
      select: {
        status: true,
        baseFee: true,
        guestConsents: { select: { type: true, documentVersion: true }, orderBy: { type: "asc" } },
      },
    });
    expect(session).toEqual({
      status: "PICKUP_REQUESTED",
      baseFee: 14_000,
      guestConsents: [
        { type: "TERMS_OF_SERVICE", documentVersion: "2026-10-31" },
        { type: "PRIVACY_THIRD_PARTY", documentVersion: "2026-10-31" },
      ],
    });
  });

  it("falls back to a car parked by its last four digits only when the full plate is not there", async () => {
    const lastFour = suffix.slice(-4);
    const valetSessionId = await park(lastFour, {
      boothId: otherBoothId,
      merchantId: otherMerchantId,
      parkedById: otherStaffId,
    });

    await expect(guest.getGuestSession(otherMerchantId, plate("22가"), NOW)).resolves.toMatchObject(
      { session: { plateNumber: plate("22가") } },
    );
    await expect(guest.getGuestSession(otherMerchantId, plate("55가"), NOW)).resolves.toMatchObject(
      { session: { plateNumber: lastFour } },
    );
    await expect(
      guest.requestGuestPickup(
        otherMerchantId,
        { plateNumber: plate("55가"), agreed: true, documentVersion: "2026-10-31" },
        NOW,
      ),
    ).resolves.toMatchObject({ ok: true, valetSessionId });
  });
});
