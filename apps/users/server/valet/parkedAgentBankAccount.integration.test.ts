import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { getCurrentSession as GetCurrentSession } from "./getCurrentSession";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;
const NOW = new Date("2026-11-30T05:00:00.000Z");

let prisma: PrismaClient;
let getCurrentSession: typeof GetCurrentSession;
let userId: number;
let merchantId: number;
let staffIds: number[];

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for bank account integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const account = (accountHolder: string, effectiveFrom: string) => ({
  bankName: "테스트은행",
  accountNumber: "123-456",
  accountHolder,
  effectiveFrom: new Date(effectiveFrom),
});

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  ({ getCurrentSession } = await import("./getCurrentSession"));

  const suffix = `${Date.now()}`;
  const [parker, colleague] = await Promise.all([
    prisma.staff.create({
      data: {
        role: "VALET_AGENT",
        bankAccounts: {
          create: [
            account("주차 요원 예전", "2026-11-01T00:00:00.000Z"),
            account("주차 요원", "2026-11-20T00:00:00.000Z"),
            account("주차 요원 예정", "2026-12-10T00:00:00.000Z"),
          ],
        },
      },
      select: { id: true },
    }),
    prisma.staff.create({
      data: {
        role: "VALET_AGENT",
        bankAccounts: { create: account("다른 요원", "2026-11-25T00:00:00.000Z") },
      },
      select: { id: true },
    }),
  ]);
  staffIds = [parker.id, colleague.id];
  const merchant = await prisma.merchant.create({
    data: {
      name: `bank-account-${suffix}`,
      address: "서울시 테스트구",
      booth: {
        create: { agents: { create: [{ staffId: parker.id }, { staffId: colleague.id }] } },
      },
    },
    select: { id: true, booth: { select: { id: true } } },
  });
  merchantId = merchant.id;
  userId = (await prisma.user.create({ data: {}, select: { id: true } })).id;
  await prisma.valetSession.create({
    data: {
      userId,
      merchantId,
      boothId: merchant.booth!.id,
      plateNumber: `99호${suffix.slice(-4)}`,
      status: "PICKUP_REQUESTED",
      parkedAt: new Date("2026-11-30T03:00:00.000Z"),
      parkedById: parker.id,
      pickupRequestedAt: NOW,
    },
  });
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.merchant.deleteMany({ where: { id: merchantId } });
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("pickup bank account", () => {
  it("shows the parking agent's current account", async () => {
    await expect(getCurrentSession(userId, NOW)).resolves.toMatchObject({
      bankAccount: { bankName: "테스트은행", accountNumber: "123-456", accountHolder: "주차 요원" },
    });
  });

  it("hides the account after the parking agent is blocked", async () => {
    await prisma.boothAgent.updateMany({
      where: { staffId: staffIds[0] },
      data: { blockedAt: NOW },
    });

    await expect(getCurrentSession(userId, NOW)).resolves.toMatchObject({
      bankAccount: null,
      bankAccountUnavailable: true,
    });
  });
});
