import { getActiveUserIdFromAccessToken } from "@makkigo/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import TicketHistory from "@/features/ticket/components/TicketHistory";
import { ACCESS_TOKEN_COOKIE } from "@/server/auth/authCookies";
import { getTickets } from "@/server/valet/getTickets";

interface TicketPageProps {
  // ?scratch={세션 id}: 홈 "긁기" · 앱 안 안내에서 들어오면 그 티켓 뒷면부터
  searchParams: Promise<{ scratch?: string | string[] }>;
}

const parseSessionId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export default async function TicketPage({ searchParams }: Readonly<TicketPageProps>) {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const userId = accessToken ? await getActiveUserIdFromAccessToken(accessToken) : null;
  if (!userId) redirect("/login");
  const imageBaseUrl = process.env.IMAGE_BASE_URL?.trim();
  if (!imageBaseUrl) throw new Error("IMAGE_BASE_URL is required to render ticket images");
  return (
    <TicketHistory
      tickets={await getTickets(userId)}
      imageBaseUrl={imageBaseUrl}
      scratchSessionId={parseSessionId((await searchParams).scratch)}
    />
  );
}
