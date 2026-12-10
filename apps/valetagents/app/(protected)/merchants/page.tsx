import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import MyMerchants from "@/features/merchant/components/MyMerchants";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { hasStaffLocationConsent } from "@/server/consent/staffConsents";
import { listMyMerchants } from "@/server/merchant/myMerchants";
import { requireProtectedStaff } from "@/server/onboarding/requireProtectedStaff";

export default async function MyMerchantsPage() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");
  const onboarding = await requireProtectedStaff(staffId);
  if (onboarding.state !== "COMPLETE") redirect("/onboarding");

  const [merchants, menu, locationConsented] = await Promise.all([
    listMyMerchants(staffId),
    getStaffMenuAccess(staffId),
    hasStaffLocationConsent(staffId),
  ]);
  if (!menu) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <MyMerchants staffId={staffId} menu={menu} merchants={merchants} locationConsented={locationConsented} />
    </QueryProvider>
  );
}
