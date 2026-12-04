import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { createArrivalSession as CreateArrivalSession } from "./createArrivalSession";
import type { getMerchantDetail as GetMerchantDetail } from "@/server/merchant/getMerchantDetail";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;

let prisma: PrismaClient;
let createArrivalSession: typeof CreateArrivalSession;
let getMerchantDetail: typeof GetMerchantDetail;
let userId: number;
let merchantId: number;

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for arrival integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  ({ createArrivalSession } = await import("./createArrivalSession"));
  ({ getMerchantDetail } = await import("@/server/merchant/getMerchantDetail"));

  const suffix = `${Date.now()}`;
  userId = (
    await prisma.user.create({
      data: { vehicle: { create: { plateNumber: `77하${suffix.slice(-4)}` } } },
      select: { id: true },
    })
  ).id;
  merchantId = (
    await prisma.merchant.create({
      data: { name: `no-agent-${suffix}`, address: "서울시 테스트구" },
      select: { id: true },
    })
  ).id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.merchant.deleteMany({ where: { id: merchantId } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("merchant without agents", () => {
  it("rejects the arrival notification and shows the merchant as unavailable", async () => {
    await expect(createArrivalSession(userId, { merchantId })).resolves.toEqual({
      ok: false,
      reason: "NO_AVAILABLE_BOOTH",
    });
    await expect(prisma.valetSession.count({ where: { userId } })).resolves.toBe(0);
    await expect(getMerchantDetail(merchantId)).resolves.toMatchObject({
      available: false,
      booth: null,
    });
  });
});
