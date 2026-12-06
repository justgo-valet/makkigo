"use client";

import { formatTicketNumber, LuckyScratchCard, TicketRenderer } from "@makkigo/ticket-design";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@makkigo/ui/components/ui/dialog";

import LuckyScratchLinks from "@/features/luckyScratch/components/LuckyScratchLinks";
import LuckyScratchSheets from "@/features/luckyScratch/components/LuckyScratchSheets";
import { useTicketHistory } from "@/features/ticket/hooks/useTicketHistory";
import {
  describeTicketIssue,
  formatIssuedDate,
  NO_MERCHANT_NAME,
} from "@/features/ticket/ticketFormat";

import type { UserTickets } from "@/libs/valet/ticketHistory";

const TICKET_SHADOW = "shadow-[0_2px_12px_rgba(3,9,15,0.18)]";

export default function TicketHistory({
  tickets,
  imageBaseUrl,
  scratchSessionId = null,
}: Readonly<{
  tickets: UserTickets;
  imageBaseUrl: string;
  scratchSessionId?: number | null;
}>) {
  const history = useTicketHistory(tickets, imageBaseUrl, scratchSessionId);
  const { openedTicket, open, close, resolveAssetUrl, sheets } = history;
  const { current, past } = tickets;

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto pt-2 pb-6 [&>*]:shrink-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
      <h1 className="text-xl font-bold text-(--base-color)">발렛 티켓</h1>

      {!current && past.length === 0 && (
        <p className="flex flex-1 items-center justify-center text-base text-(--tertiary-color)">
          아직 받은 발렛 티켓이 없어요
        </p>
      )}

      {current && (
        <section aria-label="이용 중인 티켓" className="flex flex-col items-center gap-3 px-1">
          {history.hasScratch(current) ? (
            <LuckyScratchCard
              {...history.cardProps(current)}
              className="max-w-sm"
              initialSide={history.sideOf(current)}
              front={
                <TicketRenderer
                  ariaLabel="이용 중인 발렛 티켓"
                  design={current.design}
                  resolveAssetUrl={resolveAssetUrl}
                />
              }
            />
          ) : (
            <TicketRenderer
              ariaLabel="이용 중인 발렛 티켓"
              className={`aspect-[3/4] w-full max-w-sm ${TICKET_SHADOW}`}
              design={current.design}
              resolveAssetUrl={resolveAssetUrl}
            />
          )}
          {current.merchantName && (
            <p className="text-sm text-(--tertiary-color)">{current.merchantName}</p>
          )}
          {current.ticketNumber !== null && (
            <p className="-mt-2 text-xs text-(--tertiary-color)/70 tabular-nums">
              No. {formatTicketNumber(current.ticketNumber)}
            </p>
          )}
          {current.parkedBeforeLuckyEvent && (
            <p className="text-center text-sm text-(--tertiary-color)">
              행운 스크래치 시작 전에 주차한 티켓이라 긁는 칸이 없어요.
              <br />
              다음 발렛부터 긁을 수 있어요.
            </p>
          )}
        </section>
      )}

      {history.showLuckyLinks && (
        <LuckyScratchLinks
          onPrizes={sheets.openPrizes}
          onWins={sheets.openWins}
          onRules={sheets.openRules}
        />
      )}

      {past.length > 0 && (
        <section aria-labelledby="past-tickets-title" className="flex flex-col gap-3">
          <h2 id="past-tickets-title" className="text-base font-semibold text-(--base-color)">
            지난 티켓
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
            {past.map((ticket) => (
              <li key={ticket.sessionId}>
                <button
                  type="button"
                  aria-label={`${ticket.merchantName ?? NO_MERCHANT_NAME} ${describeTicketIssue(ticket)} 티켓 크게 보기${history.canScratch(ticket) ? ", 뒷면에 긁을 칸이 있어요" : ""}`}
                  className="relative flex w-full cursor-pointer flex-col gap-2 text-left"
                  onClick={() => open(ticket)}
                >
                  <TicketRenderer
                    className={`aspect-[3/4] w-full ${TICKET_SHADOW}`}
                    design={ticket.design}
                    resolveAssetUrl={resolveAssetUrl}
                  />
                  {history.canScratch(ticket) && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white shadow-sm"
                    >
                      긁기
                    </span>
                  )}
                  <span className="flex flex-col px-0.5">
                    <span className="truncate text-sm font-medium text-(--base-color)">
                      {ticket.merchantName ?? NO_MERCHANT_NAME}
                    </span>
                    <span className="text-xs tabular-nums text-(--tertiary-color)">
                      {formatIssuedDate(ticket.issuedAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog open={openedTicket !== null} onOpenChange={(isOpen) => !isOpen && close()}>
        {openedTicket && (
          <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(24rem,calc(100%-2rem))] gap-3 overflow-y-auto rounded-2xl p-5 pt-12 sm:max-w-sm">
            {history.hasScratch(openedTicket) ? (
              <LuckyScratchCard
                {...history.cardProps(openedTicket)}
                initialSide={history.sideOf(openedTicket)}
                front={
                  <TicketRenderer
                    ariaLabel="발렛 티켓"
                    design={openedTicket.design}
                    resolveAssetUrl={resolveAssetUrl}
                  />
                }
              />
            ) : (
              <TicketRenderer
                ariaLabel="발렛 티켓"
                className={`aspect-[3/4] w-full ${TICKET_SHADOW}`}
                design={openedTicket.design}
                resolveAssetUrl={resolveAssetUrl}
              />
            )}
            <DialogTitle className="text-center text-base font-semibold text-(--base-color)">
              {openedTicket.merchantName ?? NO_MERCHANT_NAME}
            </DialogTitle>
            <DialogDescription className="-mt-2 text-center text-sm tabular-nums text-(--tertiary-color)">
              {describeTicketIssue(openedTicket)}
            </DialogDescription>
          </DialogContent>
        )}
      </Dialog>

      <LuckyScratchSheets sheets={sheets} />
    </div>
  );
}
