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

import type { addParkedVehicle as AddParkedVehicle } from "./addParkedVehicle";
import type { registerMerchant as RegisterMerchant } from "@/server/merchant/registerMerchant";
import type { PrismaClient } from "database";

let prisma: PrismaClient;
let addParkedVehicle: typeof AddParkedVehicle;
let registerMerchant: typeof RegisterMerchant;
let staffId: number;
const merchantIds: number[] = [];
const userIds: number[] = [];

const createMerchant = async () => {
  const { id } = await prisma.merchant.create({
    data: { name: `integration-add-${uniqueSuffix()}`, address: "서울시 테스트구", ...MERCHANT_POINT, tickets: { create: { versions: { create: { design: {} } } } } },
    select: { id: true },
  });
  merchantIds.push(id);
  return id;
};

const plate = () => `${String(Math.floor(Math.random() * 90) + 10)}나${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;

const freeLastFour = async (): Promise<string> => {
  const lastFour = plate().slice(-4);
  const taken = await prisma.vehicle.count({ where: { plateNumber: { endsWith: lastFour } } });
  return taken ? freeLastFour() : lastFour;
};

const registeredMerchant = async () => {
  const merchantId = await createMerchant();
  await registerMerchant(staffId, { merchantIds: [merchantId], location: LOCATION });
  return merchantId;
};

const sessionOf = (added: Awaited<ReturnType<typeof AddParkedVehicle>>) => {
  if (!added.ok) throw new Error(added.reason);
  return prisma.valetSession.findUniqueOrThrow({
    where: { id: added.valetSessionId },
    select: { plateNumber: true, vehicleId: true, userId: true },
  });
};

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ addParkedVehicle } = await import("./addParkedVehicle"));
  ({ registerMerchant } = await import("@/server/merchant/registerMerchant"));
  staffId = (await prisma.staff.create({ data: { role: "VALET_AGENT", consents: LOCATION_CONSENT }, select: { id: true } })).id;
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.valetSession.deleteMany({ where: { merchantId: { in: merchantIds } } });
  await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.staff.deleteMany({ where: { id: staffId } });
  await prisma.$disconnect();
});

describe("addParkedVehicle database integration", () => {
  it("needs a merchant of mine once I have two or more", async () => {
    const first = await createMerchant();
    const second = await createMerchant();
    const foreign = await createMerchant();
    await registerMerchant(staffId, {
      merchantIds: [first], location: LOCATION,
      name: "홍길동",
      workStartTime: "09:00",
      workEndTime: "18:00",
      bankAccount: BANK_ACCOUNT,
      feePolicy: FEE_POLICY,
    });

    const auto = await addParkedVehicle(staffId, plate());
    expect(auto.ok).toBe(true);

    await registerMerchant(staffId, { merchantIds: [second], location: LOCATION });
    await expect(addParkedVehicle(staffId, plate())).resolves.toEqual({
      ok: false,
      reason: "MERCHANT_REQUIRED",
    });
    await expect(addParkedVehicle(staffId, plate(), foreign)).resolves.toEqual({
      ok: false,
      reason: "MERCHANT_NOT_REGISTERED",
    });
    const chosen = await addParkedVehicle(staffId, plate(), second);

    const booths = await prisma.booth.findMany({
      where: { merchantId: { in: [first, second] } },
      select: { id: true, merchantId: true },
    });
    const boothOf = Object.fromEntries(booths.map(({ id, merchantId }) => [merchantId!, id]));
    const sessions = await prisma.valetSession.findMany({
      where: { id: { in: [auto, chosen].flatMap((added) => (added.ok ? [added.valetSessionId] : [])) } },
      orderBy: { id: "asc" },
      select: { merchantId: true, boothId: true, parkedById: true },
    });
    expect(sessions).toEqual([
      { merchantId: first, boothId: boothOf[first], parkedById: staffId },
      { merchantId: second, boothId: boothOf[second], parkedById: staffId },
    ]);
  });

  it("keeps only the last four digits and asks for the full plate when they repeat at the store", async () => {
    const merchantId = await registeredMerchant();
    const otherMerchantId = await registeredMerchant();
    const lastFour = await freeLastFour();

    const added = await addParkedVehicle(staffId, lastFour, merchantId);
    await expect(sessionOf(added)).resolves.toEqual({ plateNumber: lastFour, vehicleId: null, userId: null });

    await expect(addParkedVehicle(staffId, lastFour, merchantId)).resolves.toEqual({
      ok: false,
      reason: "PLATE_NUMBER_AMBIGUOUS",
    });
    await expect(addParkedVehicle(staffId, lastFour, otherMerchantId)).resolves.toMatchObject({ ok: true });
  });

  it("links the one customer car whose plate ends with the last four digits", async () => {
    const merchantId = await registeredMerchant();
    const lastFour = await freeLastFour();
    const plateNumber = `12나${lastFour}`;
    const { id: userId, vehicle } = await prisma.user.create({
      data: { vehicle: { create: { plateNumber } } },
      select: { id: true, vehicle: { select: { id: true } } },
    });
    userIds.push(userId);

    const added = await addParkedVehicle(staffId, lastFour, merchantId);
    expect(added).toMatchObject({ ok: true, notice: { userId, plateNumber } });
    await expect(sessionOf(added)).resolves.toEqual({ plateNumber, vehicleId: vehicle!.id, userId });
  });
});
