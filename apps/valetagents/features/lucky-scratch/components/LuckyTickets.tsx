"use client";

import { cn, FieldError } from "@makkigo/ui";
import { formatTicketNumber, TicketRenderer } from "@makkigo/ticket-design";
import { useState } from "react";

import AppHeader from "@/components/layouts/AppHeader";

import { formatDateTime, formatPlateNumber, splitByToday, ticketMark } from "../formatters";
import { useLuckyTickets } from "../hooks/useLuckyTickets";

import LuckyEventBar from "./LuckyEventBar";
import LuckyTicketDetail from "./LuckyTicketDetail";
import LuckyWinNotice from "./LuckyWinNotice";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { CurrentLuckyEventResponse, LuckyTicket, LuckyTicketsResponse } from "@/libs/luckyScratch/contracts";

interface LuckyTicketsProps {
  staffId: number;
  menu: MenuAccess;
  imageBaseUrl: string;
  initialTickets: LuckyTicketsResponse;
  initialEvent: CurrentLuckyEventResponse;
  initialDataUpdatedAt: number;
}

const MARK_CLASS = {
  scratch: "bg-(--primary-color) text-white",
  win: "bg-(--primary-color)/10 text-(--primary-color)",
  muted: "bg-slate-100 text-(--tertiary-color)",
} as const;

export default function LuckyTickets({ menu, imageBaseUrl, ...options }: Readonly<LuckyTicketsProps>) {
  const page = useLuckyTickets(options);
  // 오늘 · 최근을 나누는 기준 시각(처음 그릴 때로 고정 — 서버 · 브라우저 결과를 같게)
  const [now] = useState(options.initialDataUpdatedAt);
  const baseUrl = imageBaseUrl.endsWith("/") ? imageBaseUrl : `${imageBaseUrl}/`;
  const resolveAssetUrl = (path: string) => new URL(path, baseUrl).toString();
  const { today, earlier } = splitByToday(page.tickets.items, now);
  const winNotice = <LuckyWinNotice page={page} />;

  if (page.openedTicket) {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col pb-6">
        <AppHeader menu={menu} onBack={page.closeTicket} />
        <LuckyTicketDetail
          ticket={page.openedTicket}
          event={page.tickets.events.find(({ id }) => id === page.openedTicket?.scratch?.eventId) ?? null}
          resolveAssetUrl={resolveAssetUrl}
          scratchError={page.scratchError}
          onScratch={page.scratch}
          onRevealed={page.revealed}
        />
        {winNotice}
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col pb-6">
      <AppHeader menu={menu} backHref="/" />
      <h1 className="mt-4 text-xl font-bold text-(--base-color)">발렛 티켓</h1>
      <p className="mt-1 text-sm break-keep text-(--tertiary-color)">
        최근 2주 동안 내가 주차를 완료한 티켓이에요.
      </p>

      {page.event && <LuckyEventBar event={page.event} className="mt-4" />}

      {page.ticketsError && <FieldError className="mt-4">{page.ticketsError}</FieldError>}

      {page.tickets.items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-(--tertiary-color)">최근 2주 동안 주차를 완료한 티켓이 없어요.</p>
      ) : (
        <>
          <TicketList title="오늘" tickets={today} resolveAssetUrl={resolveAssetUrl} onOpen={page.openTicket} />
          <TicketList title="최근" tickets={earlier} resolveAssetUrl={resolveAssetUrl} onOpen={page.openTicket} />
        </>
      )}
      {winNotice}
    </div>
  );
}

function TicketList({
  title,
  tickets,
  resolveAssetUrl,
  onOpen,
}: Readonly<{
  title: string;
  tickets: LuckyTicket[];
  resolveAssetUrl: (path: string) => string;
  onOpen: (sessionId: number) => void;
}>) {
  if (tickets.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="text-base font-semibold text-(--base-color)">{title}</h2>
      <ul className="mt-2 overflow-hidden rounded-2xl bg-white text-(--base-color)">
        {tickets.map((ticket) => {
          const mark = ticketMark(ticket);
          return (
            <li key={ticket.sessionId} className="border-b last:border-b-0">
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                aria-label={`${formatPlateNumber(ticket.plateNumber)} 티켓 보기${mark ? ` · ${mark.label}` : ""}`}
                onClick={() => onOpen(ticket.sessionId)}
              >
                <TicketRenderer
                  className="aspect-[3/4] w-12 shrink-0 shadow-[0_1px_6px_rgba(3,9,15,0.18)]"
                  design={ticket.design}
                  resolveAssetUrl={resolveAssetUrl}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold tabular-nums">{formatPlateNumber(ticket.plateNumber)}</span>
                  <span className="block truncate text-sm text-(--tertiary-color)">
                    {ticket.merchantName ?? "스토어 없음"}
                  </span>
                  <span className="block text-xs tabular-nums text-(--tertiary-color)">
                    {formatDateTime(ticket.parkedAt)} 주차{ticket.status === "COMPLETED" && " · 출차 완료"}
                    {ticket.ticketNumber !== null && ` · No. ${formatTicketNumber(ticket.ticketNumber)}`}
                  </span>
                </span>
                {mark && (
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", MARK_CLASS[mark.tone])}>
                    {mark.label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
