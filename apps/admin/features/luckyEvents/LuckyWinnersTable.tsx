import { cn } from "@makkigo/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";
import Link from "next/link";

import { formatDateTime, formatPhone, formatWon } from "@/features/common/formatters";
import Pagination from "@/features/common/Pagination";
import StatusBadge from "@/features/common/StatusBadge";
import { VALET_SESSION_STATUS } from "@/features/common/statusLabels";
import { LUCKY_AUDIENCE_LABELS, LUCKY_DELIVERY_LABELS, luckyDeliveryStatuses } from "@/libs/luckyEvent/contracts";

import LuckyDeliveryButton from "./LuckyDeliveryButton";

import type { StatusBadgeProps } from "@/features/common/StatusBadge";
import type { listLuckyWinners } from "@/server/luckyEvent/luckyWinners";
import type { LuckyDeliveryStatus } from "database";

const DELIVERY_TONE = {
  PENDING: "warning",
  SENT: "success",
  UNREACHABLE: "danger",
  CANCELLED: "neutral",
} as const satisfies Record<LuckyDeliveryStatus, StatusBadgeProps["tone"]>;

const parseDeliveryStatus = (value: string | string[] | undefined) =>
  luckyDeliveryStatuses.find((status) => status === value) ?? null;

type Winners = Awaited<ReturnType<typeof listLuckyWinners>>;

// 당첨자 목록(지급 상태 필터 · 표 · 쪽 넘김). 이벤트 하나의 당첨자 화면과 모든 이벤트 당첨자 화면이 함께 쓴다
export default function LuckyWinnersTable({
  winners,
  total,
  page,
  pageCount,
  status,
  toHref,
  personLabel,
  showPhoneConfirm,
  showEvent = false,
}: Readonly<{
  winners: Winners["winners"];
  total: number;
  page: number;
  pageCount: number;
  status: LuckyDeliveryStatus | null;
  toHref: (status: LuckyDeliveryStatus | null, page?: number) => string;
  personLabel: string;
  showPhoneConfirm: boolean;
  showEvent?: boolean;
}>) {
  return (
    <>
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
              {showEvent && <TableHead>이벤트</TableHead>}
              <TableHead>상품</TableHead>
              <TableHead>{personLabel} · 휴대폰</TableHead>
              {showPhoneConfirm && <TableHead>번호 확인</TableHead>}
              <TableHead>발렛</TableHead>
              <TableHead>지급</TableHead>
              <TableHead>메모</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {winners.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-(--tertiary-color)">
                  아직 당첨자가 없어요.
                </TableCell>
              </TableRow>
            )}
            {winners.map((winner) => {
              const session = winner.valetSession;
              return (
                <TableRow key={winner.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(winner.createdAt)}</TableCell>
                  {showEvent && (
                    <TableCell>
                      <Link href={`/lucky-events/${winner.event.id}/winners`} className="text-primary hover:underline">
                        {winner.event.title}
                      </Link>
                      <span className="block text-xs text-(--tertiary-color)">{LUCKY_AUDIENCE_LABELS[winner.event.audience]}</span>
                    </TableCell>
                  )}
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
                  {showPhoneConfirm && (
                    <TableCell className="whitespace-nowrap">
                      {winner.event.audience === "AGENT" ? (
                        <span className="text-(--tertiary-color)">-</span>
                      ) : winner.phoneConfirmedAt ? (
                        formatDateTime(winner.phoneConfirmedAt)
                      ) : (
                        <span className="text-(--tertiary-color)">확인 전</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <span className="tabular-nums">
                      #{session.id} {session.plateNumber}
                    </span>{" "}
                    <StatusBadge {...VALET_SESSION_STATUS[session.status]} />
                    <span className="block text-xs text-(--tertiary-color)">
                      {session.merchant?.name ?? "스토어 없음"} · 주차 {session.parkedBy?.name ?? "-"}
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
                        eventId={winner.event.id}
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

export { parseDeliveryStatus };
