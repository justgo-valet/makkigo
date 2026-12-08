import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { recordLocationUse as RecordLocationUse } from "@/server/location/recordLocationUse";
import type { listMapMerchants as ListMapMerchants } from "@/server/merchant/listMapMerchants";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;
const NOW = new Date("2026-12-06T03:00:00Z");

let prisma: PrismaClient;
let listMapMerchants: typeof ListMapMerchants;
let recordLocationUse: typeof RecordLocationUse;
let staffIds: number[] = [];
let merchantIds: Record<"usable" | "noCoordinates" | "noAgent" | "blocked" | "deleted", number>;
let userIds: Record<"agreed" | "agreedOldTerms" | "declined", number>;

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for map merchant integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const fee = (staffId: number, baseMinutes: number, baseFee: number, effectiveFrom: string) => ({
  staffId,
  baseMinutes,
  baseFee,
  extraUnitMinutes: 30,
  extraUnitFee: 1000,
  effectiveFrom: new Date(effectiveFrom),
});

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) return;
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  ({ listMapMerchants } = await import("@/server/merchant/listMapMerchants"));
  ({ recordLocationUse } = await import("@/server/location/recordLocationUse"));

  const suffix = `${Date.now()}`;
  const createStaff = async (label: string) =>
    (
      await prisma.staff.create({
        data: { role: "VALET_AGENT", name: `map-${label}-${suffix}` },
        select: { id: true },
      })
    ).id;
  const agent = await createStaff("agent");
  const otherAgent = await createStaff("other");
  const blockedAgent = await createStaff("blocked");
  staffIds = [agent, otherAgent, blockedAgent];
  await prisma.staffFeePolicy.createMany({
    data: [
      fee(agent, 60, 2000, "2026-11-01T00:00:00Z"),
      fee(agent, 120, 3000, "2026-12-01T00:00:00Z"),
      fee(agent, 60, 9000, "2027-01-01T00:00:00Z"),
      fee(otherAgent, 60, 5000, "2026-11-01T00:00:00Z"),
      fee(blockedAgent, 180, 9000, "2026-11-01T00:00:00Z"),
    ],
  });

  const coordinates = { latitude: 37.5, longitude: 127.03 };
  const createMerchant = async (
    label: string,
    data: {
      coordinates?: typeof coordinates;
      agents?: { staffId: number; blockedAt?: Date }[];
      deletedAt?: Date;
    },
  ) =>
    (
      await prisma.merchant.create({
        data: {
          name: `map-${label}-${suffix}`,
          address: "서울시 테스트구",
          ...data.coordinates,
          deletedAt: data.deletedAt,
          booth: {
            create: {
              agents: { create: data.agents ?? [] },
            },
          },
        },
        select: { id: true },
      })
    ).id;

  merchantIds = {
    usable: await createMerchant("usable", {
      coordinates,
      agents: [
        { staffId: agent },
        { staffId: otherAgent },
        { staffId: blockedAgent, blockedAt: NOW },
      ],
    }),
    noCoordinates: await createMerchant("no-coordinates", { agents: [{ staffId: agent }] }),
    noAgent: await createMerchant("no-agent", { coordinates }),
    blocked: await createMerchant("blocked", {
      coordinates,
      agents: [{ staffId: blockedAgent, blockedAt: NOW }],
    }),
    deleted: await createMerchant("deleted", {
      coordinates,
      agents: [{ staffId: agent }],
      deletedAt: NOW,
    }),
  };

  const createUser = async (agreed: boolean, documentVersion = "2026-12-06") =>
    (
      await prisma.user.create({
        data: {
          consents: { create: { type: "LOCATION_BASED_SERVICE", agreed, documentVersion } },
        },
        select: { id: true },
      })
    ).id;
  userIds = {
    agreed: await createUser(true),
    agreedOldTerms: await createUser(true, "2026-10-31"),
    declined: await createUser(false),
  };
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.user.deleteMany({ where: { id: { in: Object.values(userIds) } } });
  await prisma.merchant.deleteMany({ where: { id: { in: Object.values(merchantIds) } } });
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("map merchants", () => {
  it("lists only usable merchants with coordinates and the range of their active agents' current fees", async () => {
    const { merchants } = await listMapMerchants(NOW);
    const ours = merchants.filter(({ id }) => Object.values(merchantIds).includes(id));

    expect(ours).toEqual([
      {
        id: merchantIds.usable,
        name: expect.stringContaining("map-usable-"),
        address: "서울시 테스트구",
        addressDetail: null,
        latitude: 37.5,
        longitude: 127.03,
        photoUrl: null,
        feeRange: {
          baseMinutes: { min: 60, max: 120 },
          baseFee: { min: 3000, max: 5000 },
          extraUnitMinutes: { min: 30, max: 30 },
          extraUnitFee: { min: 1000, max: 1000 },
        },
      },
    ]);
  });

  it("records nearby-merchant location use only for members who agreed to the current terms", async () => {
    await expect(
      recordLocationUse(userIds.agreed, { purpose: "NEARBY_MERCHANTS" }),
    ).resolves.toEqual({ ok: true });
    const refused = { ok: false, reason: "LOCATION_CONSENT_REQUIRED" };
    await expect(
      Promise.all(
        [userIds.agreedOldTerms, userIds.declined].map((userId) =>
          recordLocationUse(userId, { purpose: "NEARBY_MERCHANTS" }),
        ),
      ),
    ).resolves.toEqual([refused, refused]);

    await expect(
      prisma.locationUseLog.findMany({
        where: { userId: { in: Object.values(userIds) } },
        select: { userId: true, purpose: true, valetSessionId: true },
      }),
    ).resolves.toEqual([
      { userId: userIds.agreed, purpose: "NEARBY_MERCHANTS", valetSessionId: null },
    ]);
  });
});
