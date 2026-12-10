import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import ConsentStep from "@/features/onboarding/components/ConsentStep";
import OnboardingShell from "@/features/onboarding/components/OnboardingShell";
import { getOnboardingMenu } from "@/libs/auth/menuItems";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { hasStaffLocationConsent } from "@/server/consent/staffConsents";
import { getStaffOnboardingState } from "@/server/onboarding/getStaffOnboardingState";
import { getStaffSettings } from "@/server/staff/staffSettings";

export default async function OnboardingPage() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");

  const initialStatus = await getStaffOnboardingState(staffId);
  if (!initialStatus) redirect("/login");
  if (initialStatus.state === "COMPLETE") redirect("/");
  const menu = getOnboardingMenu(staffId, initialStatus.role);
  if (initialStatus.state === "ROLE_REQUIRED") {
    return (
      <QueryProvider sessionKey={staffId}>
        <ConsentStep menu={menu} />
      </QueryProvider>
    );
  }

  const [settings, locationConsented] = await Promise.all([
    getStaffSettings(staffId),
    hasStaffLocationConsent(staffId),
  ]);
  if (!settings) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <OnboardingShell staffId={staffId} menu={menu} profile={settings} locationConsented={locationConsented} />
    </QueryProvider>
  );
}
