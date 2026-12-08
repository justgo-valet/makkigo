import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { BANK_ACCOUNT, connectTestDatabase, FEE_POLICY, uniqueSuffix } from "@/test/testDatabase";

import type { registerMerchant as RegisterMerchant } from "./registerMerchant";
import type { searchMerchants as SearchMerchants } from "./searchMerchants";
import type { getStaffOnboardingState as GetStaffOnboardingState } from "@/server/onboarding/getStaffOnboardingState";
import type { PrismaClient } from "database";

let prisma: PrismaClient;
let registerMerchant: typeof RegisterMerchant;
let searchMerchants: typeof SearchMerchants;
let getStaffOnboardingState: typeof GetStaffOnboardingState;
let suffix: string;
let staffId: number;
let merchantId: number;
let noTicketMerchantId: number;
let otherMerchantIds: number[];

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ registerMerchant } = await import("./registerMerchant"));
  ({ searchMerchants } = await import("./searchMerchants"));
  ({ getStaffOnboardingState } = await import("@/server/onboarding/getStaffOnboardingState"));

  suffix = uniqueSuffix();
  staffId = (await prisma.staff.create({ data: { role: "VALET_AGENT" }, select: { id: true } })).id;
  merchantId = (
    await prisma.merchant.create({
      data: { name: `integration-register-${suffix}`, address: "서울시 테스트구" },
      select: { id: true },
    })
  ).id;
  const issueTicketDesign = (id: number) =>
    prisma.ticket.create({
      data: { merchantId: id, versions: { create: { design: {} } } },
      select: { id: true },
    });
  await issueTicketDesign(merchantId);
  otherMerchantIds = await Promise.all(
    [1, 2].map(async (index) => {
      const merchant = await prisma.merchant.create({
        data: { name: `integration-register-other-${index}-${suffix}`, address: "서울시 테스트구" },
        select: { id: true },
      });
      await issueTicketDesign(merchant.id);
      return merchant.id;
    }),
  );
  noTicketMerchantId = (
    await prisma.merchant.create({
      data: { name: `integration-register-noticket-${suffix}`, address: "서울시 테스트구" },
      select: { id: true },
    })
  ).id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.merchant.deleteMany({ where: { id: { in: [merchantId, noTicketMerchantId, ...otherMerchantIds] } } });
  await prisma.staff.deleteMany({ where: { id: staffId } });
  await prisma.$disconnect();
});

describe("registerMerchant database integration", () => {
  it("refuses a merchant that has no ticket design yet", async () => {
    await expect(registerMerchant(staffId, { merchantIds: [merchantId, noTicketMerchantId] })).resolves.toEqual({
      ok: false,
      reason: "TICKET_DESIGN_REQUIRED",
    });
    await expect(prisma.boothAgent.count({ where: { staffId } })).resolves.toBe(0);
  });

  it("registers the chosen merchant at once and finishes onboarding", async () => {
    await expect(getStaffOnboardingState(staffId)).resolves.toMatchObject({ state: "MERCHANT_REQUIRED" });
    await expect(registerMerchant(staffId, { merchantIds: [merchantId] })).resolves.toEqual({
      ok: false,
      reason: "BANK_ACCOUNT_REQUIRED",
    });
    await expect(registerMerchant(staffId, { merchantIds: [merchantId], bankAccount: BANK_ACCOUNT })).resolves.toEqual({
      ok: false,
      reason: "FEE_POLICY_REQUIRED",
    });
    await expect(
      registerMerchant(staffId, { merchantIds: [merchantId], bankAccount: BANK_ACCOUNT, feePolicy: FEE_POLICY }),
    ).resolves.toEqual({ ok: false, reason: "NAME_REQUIRED" });

    await expect(
      registerMerchant(staffId, {
        merchantIds: [merchantId],
        name: "홍길동",
        workStartTime: "09:00",
        workEndTime: "18:00",
        bankAccount: BANK_ACCOUNT,
        feePolicy: FEE_POLICY,
      }),
    ).resolves.toEqual({ ok: true });

    await expect(getStaffOnboardingState(staffId)).resolves.toMatchObject({
      state: "COMPLETE",
      nextPath: "/",
      name: "홍길동",
    });
    await expect(
      prisma.staffBankAccount.findMany({ where: { staffId }, select: { bankName: true } }),
    ).resolves.toEqual([{ bankName: BANK_ACCOUNT.bankName }]);
    await expect(
      prisma.staffFeePolicy.findMany({
        where: { staffId },
        select: { baseMinutes: true, baseFee: true, extraUnitMinutes: true, extraUnitFee: true },
      }),
    ).resolves.toEqual([FEE_POLICY]);
    await expect(registerMerchant(staffId, { merchantIds: [merchantId] })).resolves.toEqual({
      ok: false,
      reason: "ALREADY_REGISTERED",
    });
  });

  it("refuses to register again at a merchant that blocked the agent", async () => {
    await prisma.boothAgent.updateMany({
      where: { staffId, booth: { merchantId } },
      data: { blockedAt: new Date() },
    });

    await expect(getStaffOnboardingState(staffId)).resolves.toMatchObject({ state: "MERCHANT_REQUIRED" });
    const search = await searchMerchants(staffId, `integration-register-${suffix}`);
    expect(search.items).toEqual([expect.objectContaining({ id: merchantId, myStatus: "BLOCKED" })]);
    await expect(registerMerchant(staffId, { merchantIds: [merchantId] })).resolves.toEqual({
      ok: false,
      reason: "MERCHANT_BLOCKED",
    });
  });

  it("registers several merchants at once, or none when one of them cannot be registered", async () => {
    await expect(
      registerMerchant(staffId, { merchantIds: [...otherMerchantIds, merchantId] }),
    ).resolves.toEqual({ ok: false, reason: "MERCHANT_BLOCKED" });
    await expect(
      prisma.boothAgent.count({ where: { staffId, booth: { merchantId: { in: otherMerchantIds } } } }),
    ).resolves.toBe(0);

    await expect(registerMerchant(staffId, { merchantIds: otherMerchantIds })).resolves.toEqual({ ok: true });
    await expect(
      prisma.boothAgent.count({ where: { staffId, booth: { merchantId: { in: otherMerchantIds } } } }),
    ).resolves.toBe(2);
    await expect(prisma.staffBankAccount.count({ where: { staffId } })).resolves.toBe(1);
  });
});
