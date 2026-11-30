import "server-only";

import { prisma } from "database";

import { hasMyMerchant } from "@/server/merchant/myMerchants";

import type { OnboardingStatusResponse } from "@/libs/onboarding/contracts/status";

const getStaffOnboardingState = async (
  staffId: number,
): Promise<OnboardingStatusResponse | null> => {
  const staff = await prisma.staff.findFirst({
    where: { id: staffId, deletedAt: null },
    select: { role: true, name: true },
  });
  if (!staff) return null;

  const state =
    staff.role === null
      ? "ROLE_REQUIRED"
      : (await hasMyMerchant(staffId))
        ? "COMPLETE"
        : "MERCHANT_REQUIRED";

  return {
    role: staff.role,
    state,
    nextPath: state === "COMPLETE" ? "/" : "/onboarding",
    name: staff.name,
  };
};

export { getStaffOnboardingState };
