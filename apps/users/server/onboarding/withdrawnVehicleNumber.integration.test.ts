import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { completeUserOnboarding as CompleteUserOnboarding } from "./completeUserOnboarding";
import type { isVehicleNumberAvailable as IsVehicleNumberAvailable } from "./isVehicleNumberAvailable";
import type { updateVehicleNumber as UpdateVehicleNumber } from "@/server/user/vehicle/updateVehicleNumber";
import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;

let prisma: PrismaClient;
let completeUserOnboarding: typeof CompleteUserOnboarding;
let isVehicleNumberAvailable: typeof IsVehicleNumberAvailable;
let updateVehicleNumber: typeof UpdateVehicleNumber;
const fixtureUserIds: number[] = [];

const requireTestDatabaseUrl = () => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for vehicle number integration tests");
  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  return value;
};

const uniqueDigits = () => String(Date.now() + Math.floor(Math.random() * 1000)).slice(-4);

const createUser = async (vehicle?: { plateNumber: string; withdrawn?: boolean }) => {
  const user = await prisma.user.create({
    data: {
      deletedAt: vehicle?.withdrawn ? new Date() : null,
      vehicle: vehicle ? { create: { plateNumber: vehicle.plateNumber } } : undefined,
    },
  });
  fixtureUserIds.push(user.id);
  return user;
};

beforeAll(async () => {
  process.env.DATABASE_URL = requireTestDatabaseUrl();
  ({ prisma } = await import("database"));
  ({ completeUserOnboarding } = await import("./completeUserOnboarding"));
  ({ isVehicleNumberAvailable } = await import("./isVehicleNumberAvailable"));
  ({ updateVehicleNumber } = await import("@/server/user/vehicle/updateVehicleNumber"));
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.user.deleteMany({ where: { id: { in: fixtureUserIds } } });
  await prisma.$disconnect();
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("탈퇴 회원의 차량 번호", () => {
  it("온보딩에서 탈퇴 회원의 번호는 등록되고, 활동 중인 회원의 번호는 막힌다", async () => {
    const withdrawnPlate = `59나${uniqueDigits()}`;
    const activePlate = `58나${uniqueDigits()}`;
    const withdrawn = await createUser({ plateNumber: withdrawnPlate, withdrawn: true });
    await createUser({ plateNumber: activePlate });
    const newcomer = await createUser();
    const request = { carBrand: "테스트브랜드", carModel: "테스트모델" };

    expect(await isVehicleNumberAvailable(newcomer.id, withdrawnPlate)).toBe(true);
    expect(await isVehicleNumberAvailable(newcomer.id, activePlate)).toBe(false);

    await expect(
      completeUserOnboarding(newcomer.id, {
        ...request,
        vehicleNumber: activePlate,
        phoneNumber: `010${uniqueDigits()}${uniqueDigits()}`,
      }),
    ).resolves.toEqual({ ok: false, reason: "DUPLICATE_VEHICLE" });

    await expect(
      completeUserOnboarding(newcomer.id, {
        ...request,
        vehicleNumber: withdrawnPlate,
        phoneNumber: `010${uniqueDigits()}${uniqueDigits()}`,
      }),
    ).resolves.toEqual({ ok: true });

    const owner = await prisma.vehicle.findUnique({ where: { plateNumber: withdrawnPlate } });
    expect(owner?.userId).toBe(newcomer.id);
    expect(await prisma.vehicle.findUnique({ where: { userId: withdrawn.id } })).toBeNull();
  });

  it("차량 번호 수정에서도 탈퇴 회원의 번호로 바꿀 수 있다", async () => {
    const withdrawnPlate = `57나${uniqueDigits()}`;
    await createUser({ plateNumber: withdrawnPlate, withdrawn: true });
    const member = await createUser({ plateNumber: `56나${uniqueDigits()}` });

    await expect(updateVehicleNumber(member.id, withdrawnPlate)).resolves.toEqual({ ok: true });

    const owner = await prisma.vehicle.findUnique({ where: { plateNumber: withdrawnPlate } });
    expect(owner?.userId).toBe(member.id);
  });
});
