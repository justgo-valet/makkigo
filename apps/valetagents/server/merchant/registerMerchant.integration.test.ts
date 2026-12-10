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
  staffId = (await prisma.staff.create({ data: { role: "VALET_AGENT", consents: LOCATION_CONSENT }, select: { id: true } })).id;
  merchantId = (
    await prisma.merchant.create({
      data: { name: `integration-register-${suffix}`, address: "서울시 테스트구", ...MERCHANT_POINT },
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
        data: { name: `integration-register-other-${index}-${suffix}`, address: "서울시 테스트구", ...MERCHANT_POINT },
        select: { id: true },
      });
      await issueTicketDesign(merchant.id);
      return merchant.id;
    }),
  );
  noTicketMerchantId = (
    await prisma.merchant.create({
      data: { name: `integration-register-noticket-${suffix}`, address: "서울시 테스트구", ...MERCHANT_POINT },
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
    await expect(registerMerchant(staffId, { merchantIds: [merchantId, noTicketMerchantId], location: LOCATION })).resolves.toEqual({
      ok: false,
      reason: "TICKET_DESIGN_REQUIRED",
    });
    await expect(prisma.boothAgent.count({ where: { staffId } })).resolves.toBe(0);
  });

  it("registers the chosen merchant at once and finishes onboarding", async () => {
    await expect(getStaffOnboardingState(staffId)).resolves.toMatchObject({ state: "MERCHANT_REQUIRED" });
    await expect(registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION })).resolves.toEqual({
      ok: false,
      reason: "BANK_ACCOUNT_REQUIRED",
    });
    await expect(registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION, bankAccount: BANK_ACCOUNT })).resolves.toEqual({
      ok: false,
      reason: "FEE_POLICY_REQUIRED",
    });
    await expect(
      registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION, bankAccount: BANK_ACCOUNT, feePolicy: FEE_POLICY }),
    ).resolves.toEqual({ ok: false, reason: "NAME_REQUIRED" });

    await expect(
      registerMerchant(staffId, {
        merchantIds: [merchantId], location: LOCATION,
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
    await expect(registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION })).resolves.toEqual({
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
    await expect(registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION })).resolves.toEqual({
      ok: false,
      reason: "MERCHANT_BLOCKED",
    });
  });

  it("registers several merchants at once, or none when one of them cannot be registered", async () => {
    await expect(
      registerMerchant(staffId, { merchantIds: [...otherMerchantIds, merchantId], location: LOCATION }),
    ).resolves.toEqual({ ok: false, reason: "MERCHANT_BLOCKED" });
    await expect(
      prisma.boothAgent.count({ where: { staffId, booth: { merchantId: { in: otherMerchantIds } } } }),
    ).resolves.toBe(0);

    await expect(registerMerchant(staffId, { merchantIds: otherMerchantIds, location: LOCATION })).resolves.toEqual({ ok: true });
    await expect(
      prisma.boothAgent.count({ where: { staffId, booth: { merchantId: { in: otherMerchantIds } } } }),
    ).resolves.toBe(2);
    await expect(prisma.staffBankAccount.count({ where: { staffId } })).resolves.toBe(1);
  });
  it("registers only within 50m of every chosen merchant, counting GPS accuracy up to 50m", async () => {
    const agent = await prisma.staff.create({
      data: { role: "VALET_AGENT", name: "홍길동", bankAccounts: { create: BANK_ACCOUNT }, feePolicies: { create: FEE_POLICY } },
      select: { id: true },
    });
    const createMerchant = (label: string, point: { latitude: number; longitude: number } | null) =>
      prisma.merchant.create({
        data: {
          name: `integration-register-location-${label}-${suffix}`,
          address: "서울시 테스트구",
          ...point,
          tickets: { create: { versions: { create: { design: {} } } } },
        },
        select: { id: true },
      });
    const near = await createMerchant("near", MERCHANT_POINT);
    const far = await createMerchant("far", { ...MERCHANT_POINT, latitude: MERCHANT_POINT.latitude + 0.001 });
    const unknown = await createMerchant("unknown", null);
    const register = (ids: number[], location = LOCATION) =>
      registerMerchant(agent.id, { merchantIds: ids, location, workStartTime: "09:00", workEndTime: "18:00" });
    const logs = () =>
      prisma.locationUseLog.count({ where: { staffId: agent.id, purpose: "MERCHANT_REGISTRATION" } });

    try {
      await expect(register([near.id])).resolves.toEqual({ ok: false, reason: "LOCATION_CONSENT_REQUIRED" });
      await expect(logs()).resolves.toBe(0);
      await prisma.staffConsent.create({ data: { staffId: agent.id, ...LOCATION_CONSENT.create } });

      await expect(register([unknown.id])).resolves.toEqual({ ok: false, reason: "MERCHANT_LOCATION_MISSING" });
      await expect(register([near.id, far.id])).resolves.toEqual({
        ok: false,
        reason: "TOO_FAR",
        distanceMeters: 111,
      });
      await expect(register([far.id], { ...MERCHANT_POINT, accuracy: 70 })).resolves.toMatchObject({
        reason: "TOO_FAR",
      });
      await expect(prisma.boothAgent.count({ where: { staffId: agent.id } })).resolves.toBe(0);

      const between = { ...MERCHANT_POINT, latitude: MERCHANT_POINT.latitude + 0.0005, accuracy: 10 };
      await expect(register([near.id, far.id], between)).resolves.toEqual({ ok: true });
      await expect(prisma.boothAgent.count({ where: { staffId: agent.id } })).resolves.toBe(2);
      await expect(logs()).resolves.toBe(4);
    } finally {
      await prisma.merchant.deleteMany({ where: { id: { in: [near.id, far.id, unknown.id] } } });
      await prisma.staff.delete({ where: { id: agent.id } });
    }
  });

  it("lets agents register at a review-only merchant from anywhere, found only by its exact name", async () => {
    const agent = await prisma.staff.create({
      data: {
        role: "VALET_AGENT",
        name: "홍길동",
        consents: LOCATION_CONSENT,
        bankAccounts: { create: BANK_ACCOUNT },
        feePolicies: { create: FEE_POLICY },
      },
      select: { id: true },
    });
    const name = `integration-register-review-${suffix}`;
    const review = await prisma.merchant.create({
      data: {
        name,
        address: "서울시 테스트구",
        reviewOnly: true,
        tickets: { create: { versions: { create: { design: {} } } } },
      },
      select: { id: true },
    });
    const ids = (items: { id: number }[]) => items.map(({ id }) => id);

    try {
      await expect(searchMerchants(agent.id, name.slice(0, -1)).then(({ items }) => ids(items))).resolves.not.toContain(
        review.id,
      );
      await expect(searchMerchants(agent.id, "서울시 테스트구").then(({ items }) => ids(items))).resolves.not.toContain(
        review.id,
      );
      for (const query of ["%", `${name.slice(0, -1)}_`, name.toUpperCase()]) {
        await expect(searchMerchants(agent.id, query).then(({ items }) => ids(items))).resolves.not.toContain(review.id);
      }
      await expect(searchMerchants(agent.id, name).then(({ items }) => ids(items))).resolves.toEqual([review.id]);

      const farAway = { latitude: 33.5, longitude: 126.5, accuracy: 10 };
      await expect(
        registerMerchant(agent.id, {
          merchantIds: [review.id],
          location: farAway,
          workStartTime: "09:00",
          workEndTime: "18:00",
        }),
      ).resolves.toEqual({ ok: true });
      await expect(
        registerMerchant(agent.id, {
          merchantIds: [otherMerchantIds[0]!],
          location: farAway,
          workStartTime: "09:00",
          workEndTime: "18:00",
        }),
      ).resolves.toMatchObject({ reason: "TOO_FAR" });
    } finally {
      await prisma.merchant.deleteMany({ where: { id: review.id } });
      await prisma.staff.delete({ where: { id: agent.id } });
    }
  });
});
