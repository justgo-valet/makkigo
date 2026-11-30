import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import VehicleManagement from "@/features/valet/components/VehicleManagement";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { listMyMerchants } from "@/server/merchant/myMerchants";
import { requireProtectedStaff } from "@/server/onboarding/requireProtectedStaff";
import { getStaffSettings } from "@/server/staff/staffSettings";
import { listValetSessions } from "@/server/valet/listValetSessions";

const requireImageBaseUrl = () => {
  const imageBaseUrl = process.env.IMAGE_BASE_URL;
  if (!imageBaseUrl) throw new Error("IMAGE_BASE_URL is required");
  return imageBaseUrl;
};

const loadValetSessions = async (staffId: number) => {
  const data = await listValetSessions(staffId, requireImageBaseUrl());
  return data && { data, loadedAt: Date.now() };
};

export default async function Home() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");
  const onboarding = await requireProtectedStaff(staffId);
  if (onboarding.state !== "COMPLETE") redirect("/onboarding");

  const [menu, sessions, merchants, settings] = await Promise.all([
    getStaffMenuAccess(staffId),
    loadValetSessions(staffId),
    listMyMerchants(staffId),
    getStaffSettings(staffId),
  ]);
  if (!menu || !sessions || !settings) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <VehicleManagement
        staffId={staffId}
        initialData={sessions.data}
        initialDataUpdatedAt={sessions.loadedAt}
        hasWorkTime={settings.workStartTime !== null && settings.workEndTime !== null}
        merchants={merchants.map(({ id, name }) => ({ id, name }))}
        menu={menu}
      />
    </QueryProvider>
  );
}
