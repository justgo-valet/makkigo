import { AnalyticsUser } from "@makkigo/analytics";
import { getActiveUserIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";

import OnboardingFormLayout from "@/features/onboarding/components/OnboardingFormLayout";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";

import type { ReactNode } from "react";

export default async function OnboardingLayout({ children }: Readonly<{ children: ReactNode }>) {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const userId = accessToken ? await getActiveUserIdFromAccessToken(accessToken) : null;

  return (
    <>
      {userId && <AnalyticsUser id={`user:${userId}`} />}
      <OnboardingFormLayout>{children}</OnboardingFormLayout>
    </>
  );
}
