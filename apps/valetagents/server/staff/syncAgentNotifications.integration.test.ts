import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectTestDatabase } from "@/test/testDatabase";

import type { syncAgentNotifications as SyncAgentNotifications } from "./syncAgentNotifications";
import type { PrismaClient } from "database";

let prisma: PrismaClient;
let syncAgentNotifications: typeof SyncAgentNotifications;
const staffIds: number[] = [];

const time = (value: string) => new Date(`1970-01-01T${value}:00.000Z`);

const createAgent = async (
  workStart: string,
  workEnd: string,
  notificationsEnabled: boolean,
  notificationsUpdatedAt: string,
) => {
  const { id } = await prisma.staff.create({
    data: {
      role: "VALET_AGENT",
      workStartTime: time(workStart),
      workEndTime: time(workEnd),
      notificationsEnabled,
      notificationsUpdatedAt: new Date(notificationsUpdatedAt),
    },
    select: { id: true },
  });
  staffIds.push(id);
  return id;
};

beforeAll(async () => {
  prisma = await connectTestDatabase();
  ({ syncAgentNotifications } = await import("./syncAgentNotifications"));
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.staff.deleteMany({ where: { id: { in: staffIds } } });
  await prisma.$disconnect();
});

describe("syncAgentNotifications database integration", () => {
  it("follows the work-time boundary that just passed unless the agent changed it afterwards", async () => {
    const started = await createAgent("09:00", "18:00", false, "2026-10-13T23:00:00.000Z");
    const changedAfter = await createAgent("09:00", "18:00", false, "2026-10-14T00:01:00.000Z");
    const longAgo = await createAgent("08:00", "18:00", false, "2026-10-13T22:00:00.000Z");
    const nightEnded = await createAgent("22:00", "09:00", true, "2026-10-13T23:00:00.000Z");
    const now = new Date("2026-10-14T00:02:00.000Z");

    await syncAgentNotifications(now);

    const staff = await prisma.staff.findMany({
      where: { id: { in: staffIds } },
      select: { id: true, notificationsEnabled: true, notificationsUpdatedAt: true },
    });
    expect(Object.fromEntries(staff.map((row) => [row.id, row.notificationsEnabled]))).toEqual({
      [started]: true,
      [changedAfter]: false,
      [longAgo]: false,
      [nightEnded]: false,
    });
    expect(staff.find(({ id }) => id === started)?.notificationsUpdatedAt).toEqual(now);
  });
});
