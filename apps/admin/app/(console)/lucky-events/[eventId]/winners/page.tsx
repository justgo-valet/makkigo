import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";
import Link from "next/link";
import { notFound } from "next/navigation";

import PageHeader from "@/features/common/PageHeader";
import LuckyWinnersTable, { parseDeliveryStatus } from "@/features/luckyEvents/LuckyWinnersTable";
import { LUCKY_AUDIENCE_LABELS } from "@/libs/luckyEvent/contracts";
import { requireAdminPage } from "@/server/auth/adminSession";
import { parsePage } from "@/server/common/pagination";
import { parseId } from "@/server/common/parseId";
import { readLuckyEvent } from "@/server/luckyEvent/luckyEvents";
import { listLuckyWinners, readLuckyStats } from "@/server/luckyEvent/luckyWinners";

import type { LuckyDeliveryStatus } from "database";

export default async function LuckyWinnersPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const rawId = (await params).eventId;
  const query = await searchParams;
  const status = parseDeliveryStatus(query.status);
  const page = parsePage(query.page);
  const toHref = (nextStatus: LuckyDeliveryStatus | null, nextPage = 1) => {
    const search = new URLSearchParams();
    if (nextStatus) search.set("status", nextStatus);
    if (nextPage > 1) search.set("page", String(nextPage));
    const text = search.toString();
    return `/lucky-events/${rawId}/winners${text ? `?${text}` : ""}`;
  };
  await requireAdminPage(toHref(status, page));
  const eventId = parseId(rawId);
  const event = eventId ? await readLuckyEvent(eventId) : null;
  if (!event || !eventId) notFound();
  const [stats, { winners, total, pageCount }] = await Promise.all([
    readLuckyStats(eventId),
    listLuckyWinners(eventId, { status: status ?? undefined, page }),
  ]);
  const personLabel = event.audience === "AGENT" ? "기사" : "회원";

  return (
    <>
      <PageHeader
        title={`${event.title} · 당첨자`}
        description={`${LUCKY_AUDIENCE_LABELS[event.audience]} 이벤트 · 상품은 그 발렛이 출차 완료된 뒤에 보내요.`}
        action={
          <Link href={`/lucky-events/${eventId}`} className="text-sm text-primary hover:underline">
            이벤트 설정으로
          </Link>
        }
      />
      <div className="mb-6 grid max-w-5xl grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          [`긁은 ${personLabel}`, stats.people],
          ["긁은 티켓", stats.tickets],
          ["시도", stats.attempts],
          ["당첨", stats.wins],
          ["한 번 더", stats.retries],
          ["꽝", stats.loses],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-white px-4 py-3">
            <p className="text-xs text-(--tertiary-color)">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{Number(value).toLocaleString("ko-KR")}</p>
          </div>
        ))}
      </div>
      <div className="mb-6 max-w-5xl rounded-xl border bg-white px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>상품</TableHead>
              <TableHead className="text-right">당첨</TableHead>
              <TableHead className="text-right">남은 수량</TableHead>
              <TableHead className="text-right">하루 수량</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {event.prizes.map((prize) => (
              <TableRow key={prize.id}>
                <TableCell>{prize.name}</TableCell>
                <TableCell className="text-right tabular-nums">{prize.wonCount}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {Math.max(0, prize.totalQuantity - prize.wonCount)} / {prize.totalQuantity}
                </TableCell>
                <TableCell className="text-right tabular-nums">{prize.dailyQuantity ?? "제한 없음"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <LuckyWinnersTable
        winners={winners}
        total={total}
        page={page}
        pageCount={pageCount}
        status={status}
        toHref={toHref}
        personLabel={personLabel}
        showPhoneConfirm={event.audience === "CUSTOMER"}
      />
    </>
  );
}
