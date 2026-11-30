import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import CompletedHistory from "@/features/valet/components/CompletedHistory";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { requireProtectedStaff } from "@/server/onboarding/requireProtectedStaff";
import { listCompletedValetSessions } from "@/server/valet/listCompletedValetSessions";
import { parseSeoulDate, toSeoulDate } from "@/server/valet/seoulDay";

interface HistoryPageProps {
  searchParams: Promise<{ date?: string | string[]; merchant?: string | string[] }>;
}

export default async function HistoryPage({ searchParams }: Readonly<HistoryPageProps>) {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");
  const onboarding = await requireProtectedStaff(staffId);
  if (onboarding.state !== "COMPLETE") redirect("/onboarding");

  const query = await searchParams;
  const merchant = typeof query.merchant === "string" ? query.merchant : undefined;
  const now = new Date();
  const date = parseSeoulDate(query.date, now);
  if (!date) {
    const fallback = new URLSearchParams({ date: toSeoulDate(now) });
    if (merchant) fallback.set("merchant", merchant);
    redirect(`/history?${fallback}`);
  }

  const [history, menu] = await Promise.all([
    listCompletedValetSessions(staffId, date, now),
    getStaffMenuAccess(staffId),
  ]);
  if (!menu) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <CompletedHistory menu={menu} history={history} merchant={merchant} />
    </QueryProvider>
  );
}
