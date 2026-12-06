import PageHeader from "@/features/common/PageHeader";
import LuckyWinnersTable, { parseDeliveryStatus } from "@/features/luckyEvents/LuckyWinnersTable";
import { requireAdminPage } from "@/server/auth/adminSession";
import { parsePage } from "@/server/common/pagination";
import { listLuckyWinners } from "@/server/luckyEvent/luckyWinners";

import type { LuckyDeliveryStatus } from "database";

// 모든 행운 스크래치 이벤트의 당첨자 · 지급 처리(고객 · 발렛 기사 함께, 최근 당첨 먼저)
export default async function AllLuckyWinnersPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const query = await searchParams;
  const status = parseDeliveryStatus(query.status);
  const page = parsePage(query.page);
  const toHref = (nextStatus: LuckyDeliveryStatus | null, nextPage = 1) => {
    const search = new URLSearchParams();
    if (nextStatus) search.set("status", nextStatus);
    if (nextPage > 1) search.set("page", String(nextPage));
    const text = search.toString();
    return `/lucky-winners${text ? `?${text}` : ""}`;
  };
  await requireAdminPage(toHref(status, page));
  const { winners, total, pageCount } = await listLuckyWinners(null, { status: status ?? undefined, page });

  return (
    <>
      <PageHeader
        title="당첨자 · 지급"
        description="모든 행운 스크래치 이벤트의 당첨자예요. 상품은 그 발렛이 출차 완료된 뒤에 보내요. 이벤트별 현황은 이벤트 이름을 눌러 봐요."
      />
      <LuckyWinnersTable
        winners={winners}
        total={total}
        page={page}
        pageCount={pageCount}
        status={status}
        toHref={toHref}
        personLabel="회원 · 기사"
        showPhoneConfirm
        showEvent
      />
    </>
  );
}
