"use client";

import { FieldError } from "@makkigo/ui";
import { formatTicketNumber, LuckyScratchCard, TicketRenderer } from "@makkigo/ticket-design";
import Link from "next/link";

import { formatDateTime, formatPlateNumber, formatUntil } from "../formatters";
import { luckyScratchHref } from "../luckyTabs";

import type { LuckyTicket, LuckyTicketEvent } from "@/libs/luckyScratch/contracts";
import type { LuckyScratchResult } from "@makkigo/ticket-design";

const TICKET_CLASS = "aspect-[3/4] w-full shadow-[0_2px_12px_rgba(3,9,15,0.18)]";

interface LuckyTicketDetailProps {
  ticket: LuckyTicket;
  event: LuckyTicketEvent | null;
  resolveAssetUrl: (path: string) => string;
  scratchError: string | null;
  onScratch: (attempt: number) => Promise<LuckyScratchResult>;
  onRevealed: (result: LuckyScratchResult) => void;
}

// 긁는 칸이 없을 때 티켓 아래 안내
const noScratchMessage = (ticket: LuckyTicket) => {
  if (!ticket.scratch && ticket.parkedBeforeEvent) {
    return "행운 스크래치 시작 전에 주차한 티켓이라 긁는 칸이 없어요. 다음 주차부터 긁을 수 있어요.";
  }
  // 대상 이벤트가 없는 티켓은 안내를 띄우지 않는다(이벤트를 안 하는 업체 · 기간에는 궁금해할 필요가 없음)
  if (!ticket.scratch) return null;
  if (ticket.scratch.status === "LIMIT") return "오늘 긁을 수 있는 티켓을 모두 긁었어요. 내일 다시 긁어 주세요.";
  return null;
};

export default function LuckyTicketDetail({
  ticket,
  event,
  resolveAssetUrl,
  scratchError,
  onScratch,
  onRevealed,
}: Readonly<LuckyTicketDetailProps>) {
  const { scratch } = ticket;
  const front = (
    <TicketRenderer
      ariaLabel="발렛 티켓"
      className={TICKET_CLASS}
      design={ticket.design}
      resolveAssetUrl={resolveAssetUrl}
    />
  );
  const showCard =
    scratch !== null && (scratch.canScratch || scratch.results.length > 0 || scratch.closedReason !== null);
  const message = showCard ? null : noScratchMessage(ticket);

  return (
    <div className="mt-4 flex flex-col items-center gap-3">
      <div className="w-full max-w-sm">
        {showCard && scratch ? (
          <LuckyScratchCard
            front={front}
            prizes={(event?.prizes ?? []).map(({ id, name, imageUrl }) => ({ id, name, imageUrl }))}
            results={scratch.results}
            canScratch={scratch.canScratch}
            closedReason={scratch.closedReason}
            initialSide={scratch.canScratch ? "back" : "front"}
            onScratch={onScratch}
            onRevealed={onRevealed}
            backFooter={
              <span className="flex justify-center gap-4 text-sm">
                <Link href={luckyScratchHref("prizes")} className="underline-offset-2 hover:underline">
                  경품 안내
                </Link>
                <Link href={luckyScratchHref("rules")} className="underline-offset-2 hover:underline">
                  유의사항
                </Link>
                <Link href={luckyScratchHref("wins")} className="underline-offset-2 hover:underline">
                  내 당첨 내역
                </Link>
              </span>
            }
          />
        ) : (
          front
        )}
      </div>
      {ticket.ticketNumber !== null && (
        <p className="text-xs text-(--tertiary-color)/70 tabular-nums">No. {formatTicketNumber(ticket.ticketNumber)}</p>
      )}
      {scratchError && <FieldError className="text-center">{scratchError}</FieldError>}
      {message && <p className="text-center text-sm break-keep text-(--tertiary-color)">{message}</p>}
      {showCard && scratch?.canScratch && event && (
        <p className="text-center text-sm text-(--tertiary-color)">
          티켓 뒷면을 긁어 보세요 · {formatUntil(event.endsAt)}
        </p>
      )}
      <dl className="mt-2 w-full max-w-sm overflow-hidden rounded-2xl bg-white text-sm text-(--base-color)">
        <Row label="차량 번호" value={formatPlateNumber(ticket.plateNumber)} />
        <Row label="스토어" value={ticket.merchantName ?? "스토어 없음"} />
        <Row label="주차" value={formatDateTime(ticket.parkedAt)} />
        <Row label="상태" value={ticket.status === "COMPLETED" ? "출차 완료" : "출차 전"} />
      </dl>
    </div>
  );
}

function Row({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="flex items-center justify-between border-b px-4 py-3 last:border-b-0">
      <dt className="text-(--tertiary-color)">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
