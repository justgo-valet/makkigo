import { Button } from "@makkigo/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";
import { Plus } from "lucide-react";
import Link from "next/link";

import { formatDateTime } from "@/features/common/formatters";
import PageHeader from "@/features/common/PageHeader";
import StatusBadge from "@/features/common/StatusBadge";
import { PHASE_BADGE } from "@/features/luckyEvents/luckyFormat";
import { LUCKY_AUDIENCE_LABELS } from "@/libs/luckyEvent/contracts";
import { requireAdminPage } from "@/server/auth/adminSession";
import { listLuckyEvents } from "@/server/luckyEvent/luckyEvents";

export default async function LuckyEventsPage() {
  await requireAdminPage("/lucky-events");
  const events = await listLuckyEvents();

  return (
    <>
      <PageHeader
        title="행운 스크래치"
        description="발렛 티켓 뒷면을 긁어 상품에 당첨되는 기간 한정 이벤트예요. 고객 · 발렛 기사 이벤트를 따로 만들고, 대상마다 한 번에 하나씩 진행해요."
        action={
          <Button asChild>
            <Link href="/lucky-events/new">
              <Plus aria-hidden />
              이벤트 만들기
            </Link>
          </Button>
        }
      />
      <div className="rounded-xl border bg-white px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead>누가 긁나요</TableHead>
              <TableHead>상태</TableHead>
              <TableHead>기간</TableHead>
              <TableHead>대상 스토어</TableHead>
              <TableHead className="text-right">상품</TableHead>
              <TableHead className="text-right">긁은 수</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-(--tertiary-color)">
                  아직 만든 이벤트가 없어요.
                </TableCell>
              </TableRow>
            )}
            {events.map((event) => (
              <TableRow key={event.id}>
                <TableCell>
                  <Link href={`/lucky-events/${event.id}`} className="font-medium text-primary hover:underline">
                    {event.title}
                  </Link>
                </TableCell>
                <TableCell>{LUCKY_AUDIENCE_LABELS[event.audience]}</TableCell>
                <TableCell>
                  <StatusBadge {...PHASE_BADGE[event.phase]} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(event.startsAt)} ~ {formatDateTime(event.endsAt)}
                </TableCell>
                <TableCell>{event.merchantScope === "ALL" ? "모든 스토어" : `고른 스토어 ${event.merchantCount}곳`}</TableCell>
                <TableCell className="text-right tabular-nums">{event.prizeCount}</TableCell>
                <TableCell className="text-right tabular-nums">{event.scratchCount.toLocaleString("ko-KR")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
