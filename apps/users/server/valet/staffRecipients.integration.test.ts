import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { createArrivalSession as CreateArrivalSession } from "./createArrivalSession";
import type { requestPickup as RequestPickup } from "./requestPickup";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;
const NOW = new Date("2026-11-30T05:00:00.000Z");

let prisma: PrismaClient;
let createArrivalSession: typeof CreateArrivalSession;
let requestPickup: typeof RequestPickup;
let userId: number;
let merchantIds: number[];
let staff: Record<"on" | "off" | "blocked" | "withdrawn" | "elsewhere", number>;

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for recipient integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const recipientIds = async (notificationIds: number[]) =>
  (
    await prisma.notification.findMany({
      where: { id: { in: notificationIds } },
      select: { staffId: true },
    })
  ).map(({ staffId }) => staffId);

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  ({ createArrivalSession } = await import("./createArrivalSession"));
  ({ requestPickup } = await import("./requestPickup"));

  const suffix = `${Date.now()}`;
  const createStaff = async (
    label: string,
    data: { notificationsEnabled?: boolean; deletedAt?: Date } = {},
  ) =>
    (
      await prisma.staff.create({
        data: { role: "VALET_AGENT", name: `recipient-${label}-${suffix}`, ...data },
        select: { id: true },
      })
    ).id;
  staff = {
    on: await createStaff("on"),
    off: await createStaff("off", { notificationsEnabled: false }),
    blocked: await createStaff("blocked"),
    withdrawn: await createStaff("withdrawn", { deletedAt: NOW }),
    elsewhere: await createStaff("elsewhere"),
  };
  const createMerchant = async (label: string, agents: { staffId: number; blockedAt?: Date }[]) =>
    (
      await prisma.merchant.create({
        data: {
          name: `recipient-${label}-${suffix}`,
          address: "서울시 테스트구",
          booth: { create: { agents: { create: agents } } },
        },
        select: { id: true },
      })
    ).id;
  merchantIds = [
    await createMerchant("merchant", [
      { staffId: staff.on },
      { staffId: staff.off },
      { staffId: staff.blocked, blockedAt: NOW },
      { staffId: staff.withdrawn },
    ]),
    await createMerchant("other", [{ staffId: staff.elsewhere }]),
  ];
  userId = (
    await prisma.user.create({
      data: { vehicle: { create: { plateNumber: `88허${suffix.slice(-4)}` } } },
      select: { id: true },
    })
  ).id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
  await prisma.staff.deleteMany({ where: { id: { in: Object.values(staff) } } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("arrival and pickup recipients", () => {
  it("notifies only the merchant's active agents with notifications on", async () => {
    const arrival = await createArrivalSession(userId, { merchantId: merchantIds[0] });
    if (!arrival.ok) throw new Error(arrival.reason);
    await expect(recipientIds(arrival.notificationIds)).resolves.toEqual([staff.on]);

    const booth = await prisma.booth.findUniqueOrThrow({
      where: { merchantId: merchantIds[0] },
      select: { id: true },
    });
    await prisma.valetSession.update({
      where: { id: arrival.valetSessionId },
      data: { status: "PARKED", boothId: booth.id, parkedAt: NOW, parkedById: staff.on },
    });

    const pickup = await requestPickup(userId, arrival.valetSessionId, NOW);
    if (!pickup.ok) throw new Error(pickup.reason);
    await expect(recipientIds(pickup.notificationIds)).resolves.toEqual([staff.on]);
  });
});
