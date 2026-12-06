import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectTestDatabase, uniqueSuffix } from "@/test/testDatabase";

import type { PrismaClient } from "database";

let prisma: PrismaClient;
let updateStaffPhone: typeof import("./updateStaffPhone").updateStaffPhone;
let getStaffSettings: typeof import("./staffSettings").getStaffSettings;
const staffIds: number[] = [];

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ updateStaffPhone } = await import("./updateStaffPhone"));
  ({ getStaffSettings } = await import("./staffSettings"));
});

afterAll(async () => {
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe("기사 휴대폰 번호 등록", () => {
  it("등록 · 변경하면 설정과 당첨 연락에 쓰는 번호가 바뀐다", async () => {
    const staff = await prisma.staff.create({ data: { name: `phone-${uniqueSuffix()}` }, select: { id: true } });
    staffIds.push(staff.id);
    expect((await getStaffSettings(staff.id))?.phone).toBeNull();

    expect(await updateStaffPhone(staff.id, "01012345678")).toBe(true);
    expect((await getStaffSettings(staff.id))?.phone).toBe("01012345678");
    expect(await updateStaffPhone(staff.id, "01098765432")).toBe(true);
    expect((await prisma.staff.findUnique({ where: { id: staff.id }, select: { phone: true } }))?.phone).toBe("01098765432");
  });

  it("탈퇴한 기사는 바꾸지 않는다", async () => {
    const staff = await prisma.staff.create({
      data: { name: `phone-gone-${uniqueSuffix()}`, deletedAt: new Date() },
      select: { id: true },
    });
    staffIds.push(staff.id);
    expect(await updateStaffPhone(staff.id, "01012345678")).toBe(false);
  });
});
