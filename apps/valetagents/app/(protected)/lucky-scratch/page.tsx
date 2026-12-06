import { getActiveStaffIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import QueryProvider from "@/components/providers/QueryProvider";
import LuckyScratchInfo from "@/features/lucky-scratch/components/LuckyScratchInfo";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getStaffMenuAccess } from "@/server/auth/getStaffMenuAccess";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { getCurrentLuckyEvent } from "@/server/luckyScratch/getCurrentLuckyEvent";
import { requireProtectedStaff } from "@/server/onboarding/requireProtectedStaff";

// 행운 스크래치: 기사 이벤트 요약 · 경품 / 내 당첨 / 유의사항(?tab=prizes|wins|rules) → docs/planning/lucky-scratch.md#발렛-기사-이벤트
export default async function LuckyScratchPage() {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const staffId = token ? await getActiveStaffIdFromAccessToken(token) : null;
  if (!staffId) redirect("/login");
  const onboarding = await requireProtectedStaff(staffId);
  if (onboarding.state !== "COMPLETE") redirect("/onboarding");

  const imageBaseUrl = requireImageBaseUrl();
  const now = new Date();
  const [menu, event] = await Promise.all([
    getStaffMenuAccess(staffId),
    getCurrentLuckyEvent(staffId, imageBaseUrl, now),
  ]);
  if (!menu) redirect("/login");

  return (
    <QueryProvider sessionKey={staffId}>
      <LuckyScratchInfo staffId={staffId} menu={menu} initialEvent={event} initialDataUpdatedAt={now.getTime()} />
    </QueryProvider>
  );
}
