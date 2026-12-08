import "server-only";

import { findFeePolicy, findStaffBankAccount, prisma } from "database";

import { parseWorkTime, serializeWorkTime } from "./workTime";

import type { BankAccount, FeePolicy, WorkTimeBody } from "@/libs/staff/contracts/settings";

const getStaffSettings = async (staffId: number, now = new Date()) => {
  const [staff, bankAccount, feePolicy] = await Promise.all([
    prisma.staff.findFirst({
      where: { id: staffId, deletedAt: null },
      select: { name: true, phone: true, workStartTime: true, workEndTime: true, notificationsEnabled: true },
    }),
    findStaffBankAccount(prisma, staffId, now),
    findFeePolicy(prisma, staffId, now),
  ]);
  if (!staff) return null;

  return {
    name: staff.name,
    phone: staff.phone?.trim() || null,
    workStartTime: serializeWorkTime(staff.workStartTime),
    workEndTime: serializeWorkTime(staff.workEndTime),
    notificationsEnabled: staff.notificationsEnabled,
    bankAccount,
    feePolicy,
  };
};

const updateWorkTime = async (staffId: number, { workStartTime, workEndTime }: WorkTimeBody) => {
  const { count } = await prisma.staff.updateMany({
    where: { id: staffId, deletedAt: null },
    data: {
      workStartTime: parseWorkTime(workStartTime),
      workEndTime: parseWorkTime(workEndTime),
      notificationsUpdatedAt: new Date(),
    },
  });
  return count === 1;
};

const setNotificationsEnabled = async (staffId: number, enabled: boolean) => {
  const { count } = await prisma.staff.updateMany({
    where: { id: staffId, deletedAt: null },
    data: { notificationsEnabled: enabled, notificationsUpdatedAt: new Date() },
  });
  return count === 1;
};

const addBankAccount = async (staffId: number, bankAccount: BankAccount) => {
  const staff = await prisma.staff.findFirst({ where: { id: staffId, deletedAt: null }, select: { id: true } });
  if (!staff) return false;
  await prisma.staffBankAccount.create({ data: { staffId, ...bankAccount }, select: { id: true } });
  return true;
};

const addFeePolicy = async (staffId: number, feePolicy: FeePolicy) => {
  const staff = await prisma.staff.findFirst({ where: { id: staffId, deletedAt: null }, select: { id: true } });
  if (!staff) return false;
  await prisma.staffFeePolicy.create({ data: { staffId, ...feePolicy }, select: { id: true } });
  return true;
};

export { addBankAccount, addFeePolicy, getStaffSettings, setNotificationsEnabled, updateWorkTime };
