import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import AppSessionBridge from "@/features/auth/components/AppSessionBridge";
import SettingsContent from "@/features/settings/components/SettingsContent";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { listStaffSocialAccounts } from "@/server/auth/listStaffSocialAccounts";
import { getStaffSettings } from "@/server/staff/staffSettings";

export default async function SettingsPage() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");

  const [menu, settings, socialAccounts] = await Promise.all([
    getStaffMenuAccess(staffId),
    getStaffSettings(staffId),
    listStaffSocialAccounts(staffId),
  ]);
  if (!menu || !settings) redirect("/login");

  return (
    <>
      <AppSessionBridge authenticated />
      <SettingsContent
        staffId={staffId}
        staffName={settings.name}
        staffPhone={settings.phone}
        workStartTime={settings.workStartTime}
        workEndTime={settings.workEndTime}
        bankAccount={settings.bankAccount}
        feePolicy={settings.feePolicy}
        menu={menu}
        socialAccounts={socialAccounts}
      />
    </>
  );
}
