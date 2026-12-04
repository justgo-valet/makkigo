import "server-only";

import { getStaffOnboardingState } from "@/server/onboarding/getStaffOnboardingState";

import type { MenuAccess } from "@/libs/auth/menuItems";

const getStaffMenuAccess = async (staffId: number): Promise<MenuAccess | null> => {
  const onboarding = await getStaffOnboardingState(staffId);
  if (!onboarding) return null;
  return { staffId, role: onboarding.role, onboarding: onboarding.state !== "COMPLETE" };
};

export { getStaffMenuAccess };
