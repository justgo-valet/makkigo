"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { useCloseOnAppBack } from "@/features/auth/hooks/useCloseOnAppBack";

import { getCurrentLuckyEvent, getLuckyTickets, getLuckyWins, scratchTicket } from "../apis/luckyScratch";

import type {
  CurrentLuckyEventResponse,
  LuckyPrizeSummary,
  LuckyTicketsResponse,
} from "@/libs/luckyScratch/contracts";
import type { LuckyScratchResult } from "@makkigo/ticket-design";

const SCRATCH_ERROR_MESSAGE = "긁기를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
const LIST_ERROR_MESSAGE = "발렛 티켓을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";

// 서버에서 그린 목록을 바로 다시 부르지 않게
const STALE_MS = 30_000;

type LuckySheet = "prizes" | "rules" | "wins" | null;

const luckyQueryKey = (staffId: number, name: "tickets" | "current" | "wins") =>
  ["staff", staffId, "lucky-scratch", name] as const;

interface UseLuckyTicketsOptions {
  staffId: number;
  initialTickets: LuckyTicketsResponse;
  initialEvent: CurrentLuckyEventResponse;
  initialDataUpdatedAt: number;
}

const useLuckyTickets = ({ staffId, initialTickets, initialEvent, initialDataUpdatedAt }: UseLuckyTicketsOptions) => {
  const queryClient = useQueryClient();
  const [openedSessionId, setOpenedSessionId] = useState<number | null>(null);
  const [sheet, setSheet] = useState<LuckySheet>(null);
  const [winNotice, setWinNotice] = useState<LuckyPrizeSummary | null>(null);
  const [scratchError, setScratchError] = useState<string | null>(null);
  // 당첨 결과를 받았지만 아직 다 긁지 않은 상품(다 보이면 당첨 안내를 연다)
  const pendingWin = useRef<LuckyPrizeSummary | null>(null);

  const tickets = useQuery({
    queryKey: luckyQueryKey(staffId, "tickets"),
    queryFn: ({ signal }) => getLuckyTickets(signal),
    initialData: initialTickets,
    initialDataUpdatedAt,
    staleTime: STALE_MS,
    refetchOnWindowFocus: openedSessionId === null,
  });
  const current = useQuery({
    queryKey: luckyQueryKey(staffId, "current"),
    queryFn: ({ signal }) => getCurrentLuckyEvent(signal),
    initialData: initialEvent,
    initialDataUpdatedAt,
    staleTime: STALE_MS,
  });
  const wins = useQuery({
    queryKey: luckyQueryKey(staffId, "wins"),
    queryFn: ({ signal }) => getLuckyWins(signal),
    enabled: sheet === "wins" || winNotice !== null,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["staff", staffId, "lucky-scratch"] });
  };
  const showPendingWin = () => {
    if (!pendingWin.current) return;
    setWinNotice(pendingWin.current);
    pendingWin.current = null;
  };

  const openedTicket = tickets.data.items.find((ticket) => ticket.sessionId === openedSessionId) ?? null;
  const closeTicket = () => {
    setOpenedSessionId(null);
    setScratchError(null);
    showPendingWin();
    refresh();
  };
  useCloseOnAppBack(openedTicket !== null && sheet === null && winNotice === null, closeTicket);

  return {
    tickets: tickets.data,
    ticketsError: tickets.isError ? getErrorMessage(tickets.error, LIST_ERROR_MESSAGE) : null,
    event: current.data.event,
    wins: wins.data ?? null,
    winsLoading: wins.isPending && wins.fetchStatus !== "idle",
    winsError: wins.isError ? getErrorMessage(wins.error, "당첨 내역을 불러오지 못했어요.") : null,
    sheet,
    openSheet: setSheet,
    closeSheet: () => setSheet(null),
    openedTicket,
    openTicket: (sessionId: number) => {
      setScratchError(null);
      setOpenedSessionId(sessionId);
    },
    closeTicket,
    scratchError,
    scratch: async (attempt: number): Promise<LuckyScratchResult> => {
      if (!openedTicket) throw new Error("No ticket is open");
      setScratchError(null);
      try {
        const result = await scratchTicket(openedTicket.sessionId, attempt);
        if (result.outcome === "WIN" && result.prize) pendingWin.current = result.prize;
        return { attempt: result.attempt, outcome: result.outcome, prizeId: result.prizeId, symbols: result.symbols };
      } catch (error) {
        setScratchError(getErrorMessage(error, SCRATCH_ERROR_MESSAGE));
        refresh();
        throw error;
      }
    },
    revealed: (result: LuckyScratchResult) => {
      if (result.outcome === "WIN") showPendingWin();
      refresh();
    },
    refresh,
    winNotice,
    closeWinNotice: () => setWinNotice(null),
  };
};

export { useLuckyTickets };
export type { LuckySheet };
