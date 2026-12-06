import { cn } from "@makkigo/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDateTime, formatPhone, formatWon } from "@/features/common/formatters";
import PageHeader from "@/features/common/PageHeader";
import Pagination from "@/features/common/Pagination";
import StatusBadge from "@/features/common/StatusBadge";
import { VALET_SESSION_STATUS } from "@/features/common/statusLabels";
import LuckyDeliveryButton from "@/features/luckyEvents/LuckyDeliveryButton";
import { LUCKY_AUDIENCE_LABELS, LUCKY_DELIVERY_LABELS, luckyDeliveryStatuses } from "@/libs/luckyEvent/contracts";
import { requireAdminPage } from "@/server/auth/adminSession";
import { parsePage } from "@/server/common/pagination";
import { parseId } from "@/server/common/parseId";
import { readLuckyEvent } from "@/server/luckyEvent/luckyEvents";
import { listLuckyWinners, readLuckyStats } from "@/server/luckyEvent/luckyWinners";

import type { StatusBadgeProps } from "@/features/common/StatusBadge";
import type { LuckyDeliveryStatus } from "database";

const DELIVERY_TONE = {
  PENDING: "warning",
  SENT: "success",
  UNREACHABLE: "danger",
  CANCELLED: "neutral",
} as const satisfies Record<LuckyDeliveryStatus, StatusBadgeProps["tone"]>;

const parseStatus = (value: string | string[] | undefined) =>
  luckyDeliveryStatuses.find((status) => status === value) ?? null;

export default async function LuckyWinnersPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const rawId = (await params).eventId;
  const query = await searchParams;
  const status = parseStatus(query.status);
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
      <div className="mb-4 flex flex-wrap gap-2">
        {[null, ...luckyDeliveryStatuses].map((value) => (
          <Link
            key={value ?? "ALL"}
            href={toHref(value)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              value === status ? "border-primary bg-primary text-white" : "bg-white",
            )}
          >
            {value ? LUCKY_DELIVERY_LABELS[value] : "전체"}
          </Link>
        ))}
        <span className="self-center text-sm text-(--tertiary-color)">{total.toLocaleString("ko-KR")}건</span>
      </div>
      <div className="rounded-xl border bg-white px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>당첨 시각</TableHead>
              <TableHead>상품</TableHead>
              <TableHead>{personLabel} · 휴대폰</TableHead>
              {event.audience === "CUSTOMER" && <TableHead>번호 확인</TableHead>}
              <TableHead>발렛</TableHead>
              <TableHead>지급</TableHead>
              <TableHead>메모</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {winners.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-(--tertiary-color)">
                  아직 당첨자가 없어요.
                </TableCell>
              </TableRow>
            )}
            {winners.map((winner) => {
              const session = winner.valetSession;
              return (
                <TableRow key={winner.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(winner.createdAt)}</TableCell>
                  <TableCell>
                    {winner.prize?.name}
                    <span className="block text-xs text-(--tertiary-color)">{formatWon(winner.prize?.valueWon ?? 0)}</span>
                  </TableCell>
                  <TableCell>
                    {winner.person ? (
                      <>
                        {winner.person.name ?? `#${winner.person.id}`}
                        <span className="block text-xs tabular-nums">
                          {winner.person.phone ? formatPhone(winner.person.phone) : "번호 없음"}
                        </span>
                      </>
                    ) : (
                      <span className="text-(--tertiary-color)">탈퇴</span>
                    )}
                  </TableCell>
                  {event.audience === "CUSTOMER" && (
                    <TableCell className="whitespace-nowrap">
                      {winner.phoneConfirmedAt ? formatDateTime(winner.phoneConfirmedAt) : <span className="text-(--tertiary-color)">확인 전</span>}
                    </TableCell>
                  )}
                  <TableCell>
                    <span className="tabular-nums">
                      #{session.id} {session.plateNumber}
                    </span>{" "}
                    <StatusBadge {...VALET_SESSION_STATUS[session.status]} />
                    <span className="block text-xs text-(--tertiary-color)">
                      {session.merchant?.name ?? "업체 없음"} · 주차 {session.parkedBy?.name ?? "-"}
                      {session.parkedAt && ` · ${formatDateTime(session.parkedAt)}`}
                      {session.completedAt && ` → 출차 ${formatDateTime(session.completedAt)}`}
                    </span>
                  </TableCell>
                  <TableCell>
                    {winner.deliveryStatus && (
                      <StatusBadge label={LUCKY_DELIVERY_LABELS[winner.deliveryStatus]} tone={DELIVERY_TONE[winner.deliveryStatus]} />
                    )}
                    {winner.deliveryHandledAt && (
                      <span className="block text-xs text-(--tertiary-color)">
                        {winner.deliveryHandledByAdmin?.name ?? ""} {formatDateTime(winner.deliveryHandledAt)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-48 text-xs whitespace-pre-wrap">{winner.deliveryMemo}</TableCell>
                  <TableCell>
                    {winner.deliveryStatus && (
                      <LuckyDeliveryButton
                        eventId={eventId}
                        scratchId={winner.id}
                        status={winner.deliveryStatus}
                        memo={winner.deliveryMemo}
                        sessionCompleted={session.status === "COMPLETED"}
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <Pagination page={page} pageCount={pageCount} href={(target) => toHref(status, target)} />
      </div>
    </>
  );
}
