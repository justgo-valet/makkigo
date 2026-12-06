"use client";

import { cn, FieldError } from "@makkigo/ui";
import { formatTicketNumber, TicketRenderer } from "@makkigo/ticket-design";
import { useState } from "react";

import AppHeader from "@/components/layouts/AppHeader";

import { formatDateTime, formatPlateNumber, formatUntil, splitByToday, ticketMark } from "../formatters";
import { useLuckyTickets } from "../hooks/useLuckyTickets";

import LuckySheets from "./LuckySheets";
import LuckyTicketDetail from "./LuckyTicketDetail";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { CurrentLuckyEventResponse, LuckyTicket, LuckyTicketsResponse } from "@/libs/luckyScratch/contracts";
import type { LuckySheet } from "../hooks/useLuckyTickets";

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
  const sheets = <LuckySheets page={page} />;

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
          onOpenSheet={page.openSheet}
        />
        {sheets}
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

      {page.event ? (
        <section className="mt-4 rounded-2xl bg-white px-5 py-5 shadow-[0_6px_18px_rgba(3,9,15,0.06)] ring-1 ring-slate-100">
          <p className="inline-flex rounded-full bg-(--primary-color)/10 px-2 py-0.5 text-xs font-bold tracking-wider text-(--primary-color)">
            MAKKIGO
          </p>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-(--base-color)">행운 스크래치</h2>
          <p className="mt-1 text-sm break-keep text-(--tertiary-color)">
            {page.event.title} · {formatUntil(page.event.endsAt)}
          </p>
          <p className="mt-1 text-sm text-(--tertiary-color)">
            같은 그림 3개가 나오면 당첨!
            {page.event.dailyLimit !== null && (
              <span className="ml-1 tabular-nums">
                오늘 {page.event.todayUsed}/{page.event.dailyLimit}장
              </span>
            )}
          </p>
          <LuckyLinks onOpen={page.openSheet} className="mt-4" tone="light" />
        </section>
      ) : (
        <LuckyLinks onOpen={page.openSheet} className="mt-4" tone="light" onlyWins />
      )}

      {page.ticketsError && <FieldError className="mt-4">{page.ticketsError}</FieldError>}

      {page.tickets.items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-(--tertiary-color)">최근 2주 동안 주차를 완료한 티켓이 없어요.</p>
      ) : (
        <>
          <TicketList title="오늘" tickets={today} resolveAssetUrl={resolveAssetUrl} onOpen={page.openTicket} />
          <TicketList title="최근" tickets={earlier} resolveAssetUrl={resolveAssetUrl} onOpen={page.openTicket} />
        </>
      )}
      {sheets}
    </div>
  );
}

function LuckyLinks({
  onOpen,
  className,
  tone,
  onlyWins,
}: Readonly<{ onOpen: (sheet: LuckySheet) => void; className?: string; tone: "dark" | "light"; onlyWins?: boolean }>) {
  const links = onlyWins
    ? ([["wins", "내 당첨 내역"]] as const)
    : ([
        ["prizes", "경품 안내"],
        ["rules", "유의사항"],
        ["wins", "내 당첨 내역"],
      ] as const);
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {links.map(([sheet, label]) => (
        <button
          key={sheet}
          type="button"
          className={cn(
            "rounded-full px-3 py-1.5 text-sm font-semibold",
            tone === "dark" ? "bg-white/15 text-white" : "border border-input bg-white text-(--base-color)",
          )}
          onClick={() => onOpen(sheet)}
        >
          {label}
        </button>
      ))}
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
                    {ticket.merchantName ?? "업체 없음"}
                    {ticket.ticketNumber !== null && ` · No. ${formatTicketNumber(ticket.ticketNumber)}`}
                  </span>
                  <span className="block text-xs tabular-nums text-(--tertiary-color)">
                    {formatDateTime(ticket.parkedAt)} 주차{ticket.status === "COMPLETED" && " · 출차 완료"}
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
