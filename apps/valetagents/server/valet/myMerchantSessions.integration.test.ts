import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  BANK_ACCOUNT,
  connectTestDatabase,
  FEE_POLICY,
  LOCATION,
  LOCATION_CONSENT,
  MERCHANT_POINT,
  uniqueSuffix,
} from "@/test/testDatabase";

import type { PrismaClient } from "database";

type Modules = {
  registerMerchant: typeof import("@/server/merchant/registerMerchant").registerMerchant;
  listValetSessions: typeof import("./listValetSessions").listValetSessions;
  parkValetSession: typeof import("./parkValetSession").parkValetSession;
  completePickup: typeof import("./completePickup").completePickup;
  updateCompletedFee: typeof import("./updateCompletedFee").updateCompletedFee;
  listCompletedValetSessions: typeof import("./listCompletedValetSessions").listCompletedValetSessions;
  toSeoulDate: typeof import("./seoulDay").toSeoulDate;
};

let prisma: PrismaClient;
let m: Modules;
const staffIds: number[] = [];
const merchantIds: number[] = [];

const createMerchant = async (label: string) => {
  const { id } = await prisma.merchant.create({
    data: { name: `integration-scope-${label}-${uniqueSuffix()}`, address: "서울시 테스트구", ...MERCHANT_POINT, tickets: { create: { versions: { create: { design: {} } } } } },
    select: { id: true },
  });
  merchantIds.push(id);
  return id;
};

const createAgent = async (merchantId: number) => {
  const { id } = await prisma.staff.create({ data: { role: "VALET_AGENT", consents: LOCATION_CONSENT }, select: { id: true } });
  staffIds.push(id);
  await m.registerMerchant(id, {
    merchantIds: [merchantId], location: LOCATION,
    name: "홍길동",
    workStartTime: "09:00",
    workEndTime: "18:00",
    bankAccount: BANK_ACCOUNT,
    feePolicy: FEE_POLICY,
  });
  return id;
};

const boothOf = async (merchantId: number) =>
  (await prisma.booth.findUniqueOrThrow({ where: { merchantId }, select: { id: true } })).id;

const createSession = (
  merchantId: number,
  boothId: number | null,
  status: "ARRIVING" | "PARKED" | "COMPLETED",
  createdAt = new Date(),
) =>
  prisma.valetSession.create({
    data: {
      merchantId,
      boothId,
      status,
      plateNumber: `${String(Math.floor(Math.random() * 90) + 10)}가${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`,
      createdAt,
      ...(status !== "ARRIVING" && { parkedAt: createdAt }),
      ...(status === "COMPLETED" && { completedAt: new Date() }),
    },
    select: { id: true },
  });

beforeAll(async () => {
  prisma = await connectTestDatabase();
  m = {
    ...(await import("@/server/merchant/registerMerchant")),
    ...(await import("./listValetSessions")),
    ...(await import("./parkValetSession")),
    ...(await import("./completePickup")),
    ...(await import("./updateCompletedFee")),
    ...(await import("./listCompletedValetSessions")),
    ...(await import("./seoulDay")),
  };
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { merchantId: { in: merchantIds } } });
  await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe("valet sessions of my merchants", () => {
  it("hides other merchants' sessions and sessions created before I registered", async () => {
    const mine = await createMerchant("mine");
    const other = await createMerchant("other");
    await createAgent(other);
    const otherBooth = await boothOf(other);
    const before = await createSession(mine, null, "COMPLETED", new Date(Date.now() - 60 * 60 * 1000));
    const staffId = await createAgent(mine);
    const myBooth = await boothOf(mine);
    await prisma.valetSession.update({ where: { id: before.id }, data: { boothId: myBooth } });

    const myArriving = await createSession(mine, null, "ARRIVING");
    const myCompleted = await createSession(mine, myBooth, "COMPLETED");
    const otherArriving = await createSession(other, null, "ARRIVING");
    const otherParked = await createSession(other, otherBooth, "PARKED");
    const otherCompleted = await createSession(other, otherBooth, "COMPLETED");

    const list = await m.listValetSessions(staffId, "https://images.example.com");
    expect(list?.items.map(({ id }) => id)).toEqual([myArriving.id]);
    expect(list?.items[0]?.merchantName).toContain("integration-scope-mine");

    await expect(m.parkValetSession(staffId, otherArriving.id)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
    await expect(m.completePickup(staffId, otherParked.id)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
    await expect(m.updateCompletedFee(staffId, otherCompleted.id, 5000)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
    await expect(m.updateCompletedFee(staffId, before.id, 5000)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
    await expect(m.updateCompletedFee(staffId, myCompleted.id, 5000)).resolves.toEqual({ ok: true });

    const history = await m.listCompletedValetSessions(staffId, m.toSeoulDate(new Date()));
    expect(history.items.map(({ id }) => id)).toEqual([myCompleted.id]);

    await expect(m.parkValetSession(staffId, myArriving.id)).resolves.toMatchObject({ ok: true });
    await expect(
      prisma.valetSession.findUniqueOrThrow({ where: { id: myArriving.id }, select: { boothId: true } }),
    ).resolves.toEqual({ boothId: myBooth });
  });
});
