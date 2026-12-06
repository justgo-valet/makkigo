import "server-only";

import { prisma } from "database";

// 기사 휴대폰 번호는 행운 스크래치 당첨 연락에만 쓴다(인증하지 않음, 같은 번호의 기사가 여럿일 수 있음)
export const updateStaffPhone = async (staffId: number, phoneNumber: string) => {
  const { count } = await prisma.staff.updateMany({ where: { id: staffId, deletedAt: null }, data: { phone: phoneNumber } });
  return count === 1;
};
