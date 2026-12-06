import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { confirmLuckyWinPhone } from "@/features/luckyScratch/apis/luckyScratch";
import {
  LUCKY_WINS_QUERY_KEY,
  useCurrentLuckyEvent,
  useLuckyWins,
} from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { useNumberEdit } from "@/features/mypage/hooks/useNumberEdit";
import { useProfile } from "@/features/mypage/hooks/useProfile";
import { formatPhoneNumber } from "@/libs/common/format/phoneNumber";
import { LUCKY_TAXABLE_VALUE_WON } from "@/libs/luckyScratch/contracts/luckyScratch";

import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts/luckyScratch";

type LuckyWinTarget = { scratchId: number; prize: LuckyPrizeSummary };
type LuckySheet = "prizes" | "rules" | "wins" | null;

const CONFIRM_FALLBACK_MESSAGE = "번호 확인을 저장하지 못했어요. 다시 시도해 주세요.";

// 티켓 화면의 행운 스크래치 시트들: 경품 안내 · 유의사항 · 내 당첨 내역 · 당첨 안내(번호 확인 · 바꾸기)
const useLuckyScratchSheets = () => {
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<LuckySheet>(null);
  const [win, setWin] = useState<LuckyWinTarget | null>(null);
  const current = useCurrentLuckyEvent();
  const wins = useLuckyWins(sheet === "wins");
  const profile = useProfile();
  const phoneNumber = profile.data?.phoneNumber ?? null;
  const phoneEdit = useNumberEdit("phoneNumber", phoneNumber);

  const confirm = useMutation({
    mutationFn: confirmLuckyWinPhone,
    onSuccess: () => setWin(null),
    onSettled: () => queryClient.invalidateQueries({ queryKey: LUCKY_WINS_QUERY_KEY }),
  });

  const openWin = (target: LuckyWinTarget) => {
    confirm.reset();
    setSheet(null);
    setWin(target);
  };

  const closeWin = () => {
    if (confirm.isPending) return;
    setWin(null);
    void queryClient.invalidateQueries({ queryKey: LUCKY_WINS_QUERY_KEY });
  };

  const event = current.data?.event ?? null;

  return {
    event,
    // 유의사항은 한 줄이 한 항목
    rules:
      event?.rulesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean) ?? [],
    isEventLoading: current.isPending,
    sheet,
    openPrizes: () => setSheet("prizes"),
    openRules: () => setSheet("rules"),
    openWins: () => setSheet("wins"),
    closeSheet: () => setSheet(null),
    wins: {
      items: wins.data?.wins ?? [],
      isLoading: wins.isPending,
      errorMessage: wins.isError ? "당첨 내역을 불러오지 못했어요." : null,
      retry: () => void wins.refetch(),
    },
    win: win && {
      ...win,
      // 번호 바꾸기 시트가 열려 있는 동안은 당첨 안내를 잠시 내린다(저장하면 새 번호로 다시 보임)
      isOpen: !phoneEdit.isOpen,
      phoneNumber: phoneNumber ? formatPhoneNumber(phoneNumber) : null,
      isPhoneLoading: profile.isPending,
      isTaxable: win.prize.valueWon > LUCKY_TAXABLE_VALUE_WON,
      isConfirming: confirm.isPending,
      errorMessage: confirm.isError
        ? getErrorMessage(confirm.error, CONFIRM_FALLBACK_MESSAGE)
        : null,
      confirm: () => {
        if (!confirm.isPending) confirm.mutate(win.scratchId);
      },
      changePhone: phoneEdit.open,
      close: closeWin,
    },
    openWin,
    phoneEdit,
  };
};

type LuckyScratchSheets = ReturnType<typeof useLuckyScratchSheets>;

export { useLuckyScratchSheets };
export type { LuckyScratchSheets, LuckyWinTarget };
