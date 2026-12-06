import { Card, CardContent, CardHeader, CardTitle } from "@makkigo/ui/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatWon } from "@/features/common/formatters";
import PageHeader from "@/features/common/PageHeader";
import StatusBadge from "@/features/common/StatusBadge";
import { DeleteLuckyEventButton, DeleteLuckyPrizeButton } from "@/features/luckyEvents/DeleteLuckyButtons";
import LuckyEventForm from "@/features/luckyEvents/LuckyEventForm";
import { formatPercent, PHASE_BADGE } from "@/features/luckyEvents/luckyFormat";
import LuckyPrizeFormButton from "@/features/luckyEvents/LuckyPrizeFormButton";
import { LUCKY_AUDIENCE_LABELS, LUCKY_MAX_RETRIES, LUCKY_TAXABLE_VALUE_WON, PPM_TOTAL, ticketWinPpm } from "@/libs/luckyEvent/contracts";
import { requireAdminPage } from "@/server/auth/adminSession";
import { parseId } from "@/server/common/parseId";
import { readLuckyEvent } from "@/server/luckyEvent/luckyEvents";

export default async function LuckyEventPage({ params }: Readonly<{ params: Promise<{ eventId: string }> }>) {
  const rawId = (await params).eventId;
  await requireAdminPage(`/lucky-events/${rawId}`);
  const eventId = parseId(rawId);
  const event = eventId ? await readLuckyEvent(eventId) : null;
  if (!event) notFound();

  const prizePpm = event.prizes.reduce((sum, prize) => sum + prize.probabilityPpm, 0);
  const losePpm = Math.max(0, PPM_TOTAL - prizePpm - event.retryProbabilityPpm);
  const nextOrder = event.prizes.reduce((max, prize) => Math.max(max, prize.displayOrder + 1), 0);
  // 상품 없이 시작된 이벤트는 모두 꽝이 되므로 첫 상품은 진행 중에도 더할 수 있다
  const canAddPrize = event.phase === "UPCOMING" || (event.phase === "LIVE" && event.prizes.length === 0);

  return (
    <>
      <PageHeader
        title={event.title}
        description={`${LUCKY_AUDIENCE_LABELS[event.audience]} 이벤트 · 설정과 상품을 관리해요.`}
        action={
          <div className="flex items-center gap-3">
            <StatusBadge {...PHASE_BADGE[event.phase]} />
            {event.phase !== "UPCOMING" && (
              <Link href={`/lucky-events/${event.id}/winners`} className="text-sm text-primary hover:underline">
                당첨자 · 현황
              </Link>
            )}
            {event.phase === "UPCOMING" && <DeleteLuckyEventButton eventId={event.id} title={event.title} />}
          </div>
        }
      />
      <div className="grid max-w-5xl gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>상품</CardTitle>
            {canAddPrize && <LuckyPrizeFormButton eventId={event.id} phase={event.phase} nextOrder={nextOrder} />}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {event.prizes.length === 0 && event.phase !== "ENDED" && (
              <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {event.phase === "UPCOMING"
                  ? "아직 상품이 없어요. 상품이 없으면 긁는 사람 모두 꽝이에요. 시작 전에 오른쪽 위 \"상품 추가\"로 사진 · 수량 · 확률을 넣어 주세요."
                  : "상품 없이 시작된 이벤트예요. 지금 긁는 사람은 모두 꽝이에요. 오른쪽 위 \"상품 추가\"로 바로 상품을 넣어 주세요(이번 한 번만 진행 중에 더할 수 있어요)."}
              </p>
            )}
            <p className="text-sm text-(--tertiary-color)">
              긁을 때마다: 상품 합계 {formatPercent(prizePpm)} · 한 번 더 {formatPercent(event.retryProbabilityPpm)} · 꽝 {formatPercent(losePpm)}
              {prizePpm > 0 && ` · 티켓 한 장에서 상품이 나올 확률 약 ${formatPercent(ticketWinPpm(prizePpm, event.retryProbabilityPpm))}(한 번 더 최대 ${LUCKY_MAX_RETRIES}번 포함)`}
              {event.phase !== "UPCOMING" && event.prizes.length > 0 && " · 시작한 뒤에는 상품을 더하거나 지울 수 없어요."}
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>상품</TableHead>
                  <TableHead className="text-right">가액</TableHead>
                  <TableHead className="text-right">확률</TableHead>
                  <TableHead className="text-right">당첨 / 총 수량</TableHead>
                  <TableHead className="text-right">하루 수량</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {event.prizes.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-(--tertiary-color)">
                      상품을 더해 주세요. 상품이 없으면 모두 꽝이에요.
                    </TableCell>
                  </TableRow>
                )}
                {event.prizes.map((prize) => (
                  <TableRow key={prize.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element -- CloudFront 원본 그대로 */}
                        <img src={prize.imageUrl} alt="" className="size-10 rounded-md border object-contain" />
                        <span className="font-medium">{prize.name}</span>
                        {prize.valueWon > LUCKY_TAXABLE_VALUE_WON && <StatusBadge label="제세공과금" tone="warning" />}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatWon(prize.valueWon)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(prize.probabilityPpm)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {prize.wonCount.toLocaleString("ko-KR")} / {prize.totalQuantity.toLocaleString("ko-KR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{prize.dailyQuantity?.toLocaleString("ko-KR") ?? "제한 없음"}</TableCell>
                    <TableCell>
                      {event.phase !== "ENDED" && (
                        <div className="flex justify-end gap-2">
                          <LuckyPrizeFormButton eventId={event.id} phase={event.phase} prize={prize} />
                          {event.phase === "UPCOMING" && prize.wonCount === 0 && event.prizes.length > 1 && (
                            <DeleteLuckyPrizeButton eventId={event.id} prizeId={prize.id} name={prize.name} />
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>이벤트 설정</CardTitle>
          </CardHeader>
          <CardContent>
            <LuckyEventForm event={event} phase={event.phase} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
