import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useCurrentLuckyEvent } from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { useLuckyWinConfirm } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";
import { useTicketScratch } from "@/features/luckyScratch/hooks/useTicketScratch";
import { useLayout } from "@/stores/layout";

import type { LuckyWinTarget } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";
import type { UserTicket, UserTickets } from "@/libs/valet/ticketHistory";

const useTicketHeader = () => {
  const router = useRouter();
  const setHeaderConfiguration = useLayout((state) => state.setHeaderConfiguration);

  useEffect(() => {
    const goBack = () => {
      if (window.history.length > 1) router.back();
      else router.replace("/");
    };
    setHeaderConfiguration({
      showBackButton: true,
      backButtonHandler: goBack,
      logoPosition: "hidden",
    });
    return () => setHeaderConfiguration({});
  }, [router, setHeaderConfiguration]);
};

const useTicketHistory = (
  tickets: UserTickets,
  imageBaseUrl: string,
  scratchSessionId: number | null,
) => {
  useTicketHeader();
  const all = tickets.current ? [tickets.current, ...tickets.past] : tickets.past;
  // "긁기" 로 들어온 지난 티켓은 크게 보기 창을 뒷면부터 연다
  const [openedTicket, setOpenedTicket] = useState<UserTicket | null>(
    () => tickets.past.find((ticket) => ticket.sessionId === scratchSessionId) ?? null,
  );
  const luckyEvent = useCurrentLuckyEvent().data?.event ?? null;
  const winConfirm = useLuckyWinConfirm();
  const scratch = useTicketScratch({
    tickets: all,
    onWin: (target: LuckyWinTarget) => {
      // 크게 보기 창 위에 시트를 겹치지 않게 창을 닫고 당첨 안내를 연다
      setOpenedTicket(null);
      winConfirm.openWin(target);
    },
  });
  const baseUrl = imageBaseUrl.endsWith("/") ? imageBaseUrl : `${imageBaseUrl}/`;

  return {
    openedTicket,
    open: setOpenedTicket,
    close: () => setOpenedTicket(null),
    resolveAssetUrl: (path: string) => new URL(path, baseUrl).toString(),
    sideOf: (ticket: UserTicket) =>
      ticket.sessionId === scratchSessionId ? ("back" as const) : ("front" as const),
    hasScratch: scratch.hasScratch,
    canScratch: (ticket: UserTicket) => ticket.scratch.canScratch,
    cardProps: scratch.cardProps,
    // 진행 중인 이벤트가 있을 때만 위쪽 띠로 행운 스크래치 화면을 알린다
    luckyEvent,
    winConfirm,
  };
};

export { useTicketHistory };
