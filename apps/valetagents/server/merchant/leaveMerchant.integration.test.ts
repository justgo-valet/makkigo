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

import type { leaveMerchant as LeaveMerchant } from "./leaveMerchant";
import type { registerMerchant as RegisterMerchant } from "./registerMerchant";
import type { withdrawStaff as WithdrawStaff } from "@/server/auth/withdrawStaff";
import type { getStaffOnboardingState as GetStaffOnboardingState } from "@/server/onboarding/getStaffOnboardingState";
import type { PrismaClient } from "database";

let prisma: PrismaClient;
let leaveMerchant: typeof LeaveMerchant;
let registerMerchant: typeof RegisterMerchant;
let withdrawStaff: typeof WithdrawStaff;
let getStaffOnboardingState: typeof GetStaffOnboardingState;
const staffIds: number[] = [];
const merchantIds: number[] = [];

const createMerchant = async () => {
  const { id } = await prisma.merchant.create({
    data: { name: `integration-leave-${uniqueSuffix()}`, address: "서울시 테스트구", ...MERCHANT_POINT, tickets: { create: { versions: { create: { design: {} } } } } },
    select: { id: true },
  });
  merchantIds.push(id);
  return id;
};

const createAgent = async (merchantId: number) => {
  const { id } = await prisma.staff.create({ data: { role: "VALET_AGENT", consents: LOCATION_CONSENT }, select: { id: true } });
  staffIds.push(id);
  await registerMerchant(id, {
    merchantIds: [merchantId], location: LOCATION,
    name: "홍길동",
    workStartTime: "09:00",
    workEndTime: "18:00",
    bankAccount: BANK_ACCOUNT,
    feePolicy: FEE_POLICY,
  });
  return id;
};

const createSession = async (merchantId: number, status: "ARRIVING" | "PARKED", parkedById?: number) => {
  const booth = await prisma.booth.findUniqueOrThrow({ where: { merchantId }, select: { id: true } });
  return prisma.valetSession.create({
    data: {
      merchantId,
      status,
      plateNumber: `${String(Math.floor(Math.random() * 90) + 10)}다${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`,
      ...(parkedById && { boothId: booth.id, parkedById, parkedAt: new Date() }),
    },
    select: { id: true },
  });
};

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ leaveMerchant } = await import("./leaveMerchant"));
  ({ registerMerchant } = await import("./registerMerchant"));
  ({ withdrawStaff } = await import("@/server/auth/withdrawStaff"));
  ({ getStaffOnboardingState } = await import("@/server/onboarding/getStaffOnboardingState"));
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { merchantId: { in: merchantIds } } });
  await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe("leaving a merchant and withdrawing", () => {
  it("is blocked while a car I parked is still out", async () => {
    const merchantId = await createMerchant();
    const parker = await createAgent(merchantId);
    const colleague = await createAgent(merchantId);
    const parked = await createSession(merchantId, "PARKED", parker);

    await expect(leaveMerchant(parker, merchantId)).resolves.toEqual({
      ok: false,
      reason: "PARKED_SESSION_ACTIVE",
    });
    await expect(withdrawStaff(parker)).resolves.toEqual({ ok: false, reason: "ACTIVE_VALET_SESSION" });
    await expect(leaveMerchant(colleague, merchantId)).resolves.toEqual({ ok: true });

    await prisma.valetSession.update({ where: { id: parked.id }, data: { status: "COMPLETED" } });
    await expect(leaveMerchant(parker, merchantId)).resolves.toEqual({ ok: true });
    await expect(getStaffOnboardingState(parker)).resolves.toMatchObject({ state: "MERCHANT_REQUIRED" });
  });

  it("is blocked for the last agent of a merchant with a session in progress", async () => {
    const merchantId = await createMerchant();
    const agent = await createAgent(merchantId);
    await createSession(merchantId, "ARRIVING");

    await expect(leaveMerchant(agent, merchantId)).resolves.toEqual({
      ok: false,
      reason: "LAST_AGENT_WITH_ACTIVE_SESSION",
    });
    await expect(withdrawStaff(agent)).resolves.toEqual({ ok: false, reason: "ACTIVE_VALET_SESSION" });

    await createAgent(merchantId);
    await expect(withdrawStaff(agent)).resolves.toEqual({ ok: true });
    await expect(prisma.boothAgent.count({ where: { staffId: agent } })).resolves.toBe(0);
    await expect(prisma.staffBankAccount.count({ where: { staffId: agent } })).resolves.toBe(0);
  });
});
