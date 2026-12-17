import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { scratchValetSession } from "@/features/luckyScratch/apis/luckyScratch";
import {
  LUCKY_CURRENT_QUERY_KEY,
  LUCKY_WINS_QUERY_KEY,
} from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { formatTicketFootnote } from "@/features/luckyScratch/luckyFormat";
import { markLuckySeen, readLuckySeen } from "@/features/luckyScratch/luckySeen";

import type { LuckyWinTarget } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";
import type { UserTicket } from "@/libs/valet/ticketHistory";
import type { LuckyScratchCardProps, LuckyScratchResult } from "@makkigo/ticket-design";

// 당첨 연출(도장 · 꽃가루)을 본 뒤 당첨 안내를 연다
const WIN_SHEET_DELAY_MS = 1700;
const REDUCED_WIN_SHEET_DELAY_MS = 200;
const SCRATCH_FALLBACK_MESSAGE = "긁지 못했어요. 다시 시도해 주세요";

type ScratchCardProps = Omit<LuckyScratchCardProps, "front" | "initialSide" | "backFooter">;

// 티켓 뒷면 긁기: 서버에 결과를 묻고, 다 열리면 당첨 안내 · 화면 새로 고침
const useTicketScratch = (input: {
  tickets: UserTicket[];
  onWin: (target: LuckyWinTarget) => void;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const responsesRef = useRef(new Map<string, LuckyWinTarget>());
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  // 서버 렌더에서는 비어 있고, 브라우저에서 처음 그릴 때 이 기기 기록을 읽는다(들썩임은 카드가 마운트 뒤에 정함)
  const [peeked] = useState(() => readLuckySeen("peek"));
  const { mutateAsync } = useMutation({
    mutationFn: ({ sessionId, attempt }: { sessionId: number; attempt: number }) =>
      scratchValetSession(sessionId, attempt),
  });

  const readyIds = input.tickets
    .filter((ticket) => ticket.scratch.canScratch)
    .map((ticket) => ticket.sessionId);
  const readyKey = readyIds.join(",");

  useEffect(() => {
    markLuckySeen("peek", readyKey.split(",").filter(Boolean).map(Number));
  }, [readyKey]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  const scratch =
    (sessionId: number) =>
    async (attempt: number): Promise<LuckyScratchResult> => {
      const response = await mutateAsync({ sessionId, attempt });
      if (response.prize) {
        responsesRef.current.set(`${sessionId}:${response.attempt}`, {
          scratchId: response.scratchId,
          prize: response.prize,
        });
      }
      return {
        attempt: response.attempt,
        outcome: response.outcome,
        prizeId: response.prizeId,
        symbols: response.symbols,
      };
    };

  const revealed = (sessionId: number) => (result: LuckyScratchResult) => {
    track("Lucky Scratch Revealed", { outcome: result.outcome });
    void queryClient.invalidateQueries({ queryKey: LUCKY_CURRENT_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: LUCKY_WINS_QUERY_KEY });
    router.refresh();
    if (result.outcome !== "WIN") return;
    const target = responsesRef.current.get(`${sessionId}:${result.attempt}`);
    if (!target) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const timer = setTimeout(
      () => {
        timersRef.current.delete(timer);
        input.onWin(target);
      },
      reduced ? REDUCED_WIN_SHEET_DELAY_MS : WIN_SHEET_DELAY_MS,
    );
    timersRef.current.add(timer);
  };

  // 티켓 한 장의 긁는 카드 props(앞면 · 처음 면은 화면이 정함)
  const cardProps = (ticket: UserTicket): ScratchCardProps => ({
    prizes: ticket.scratch.prizes,
    results: ticket.scratch.attempts.map((row) => ({
      attempt: row.attempt,
      outcome: row.outcome,
      prizeId: row.prizeId,
      symbols: row.symbols,
    })),
    canScratch: ticket.scratch.canScratch,
    closedReason: ticket.scratch.closedReason,
    onScratch: scratch(ticket.sessionId),
    onRevealed: revealed(ticket.sessionId),
    shape: ticket.design.shape,
    footnote: formatTicketFootnote(ticket.ticketNumber, ticket.scratch.endsAt),
    attention: ticket.scratch.canScratch && !peeked.has(ticket.sessionId),
    getErrorMessage: (error) => getErrorMessage(error, SCRATCH_FALLBACK_MESSAGE),
  });

  // 지난 티켓 칸에 붙이는 "긁기" 표시
  const hasScratch = (ticket: UserTicket) => ticket.scratch.status !== "NONE";

  return { cardProps, hasScratch };
};

export { useTicketScratch };
