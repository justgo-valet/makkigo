import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import LuckyTickets from "@/features/lucky-scratch/components/LuckyTickets";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { getCurrentLuckyEvent } from "@/server/luckyScratch/getCurrentLuckyEvent";
import { listLuckyTickets } from "@/server/luckyScratch/listLuckyTickets";
import { requireProtectedStaff } from "@/server/onboarding/requireProtectedStaff";

// 발렛 티켓: 내가 주차를 완료한 티켓 · 행운 스크래치(기사 이벤트) → docs/planning/lucky-scratch.md#발렛-기사-이벤트
export default async function ValetTicketsPage() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");
  const onboarding = await requireProtectedStaff(staffId);
  if (onboarding.state !== "COMPLETE") redirect("/onboarding");

  const imageBaseUrl = requireImageBaseUrl();
  const now = new Date();
  const [menu, tickets, event] = await Promise.all([
    getStaffMenuAccess(staffId),
    listLuckyTickets(staffId, imageBaseUrl, now),
    getCurrentLuckyEvent(staffId, imageBaseUrl, now),
  ]);
  if (!menu) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <LuckyTickets
        staffId={staffId}
        menu={menu}
        imageBaseUrl={imageBaseUrl}
        initialTickets={tickets}
        initialEvent={event}
        initialDataUpdatedAt={now.getTime()}
      />
    </QueryProvider>
  );
}
