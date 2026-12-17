import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { confirmLuckyWinPhone } from "@/features/luckyScratch/apis/luckyScratch";
import { LUCKY_WINS_QUERY_KEY } from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { useNumberEdit } from "@/features/mypage/hooks/useNumberEdit";
import { useProfile } from "@/features/mypage/hooks/useProfile";
import { formatPhoneNumber } from "@/libs/common/format/phoneNumber";
import { LUCKY_TAXABLE_VALUE_WON } from "@/libs/luckyScratch/contracts/luckyScratch";

import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts/luckyScratch";

type LuckyWinTarget = { scratchId: number; prize: LuckyPrizeSummary };

const CONFIRM_FALLBACK_MESSAGE = "번호 확인을 저장하지 못했어요. 다시 시도해 주세요.";

// 당첨 안내(번호 확인 · 바꾸기): 티켓 화면에서 긁어 당첨됐을 때 · 행운 스크래치 "내 당첨" 의 "번호 확인 전 ›"
const useLuckyWinConfirm = () => {
  const queryClient = useQueryClient();
  const [win, setWin] = useState<LuckyWinTarget | null>(null);
  const profile = useProfile();
  const phoneNumber = profile.data?.phoneNumber ?? null;
  const phoneEdit = useNumberEdit("phoneNumber", phoneNumber);

  const confirm = useMutation({
    mutationFn: confirmLuckyWinPhone,
    onSuccess: () => {
      track("Lucky Win Confirmed");
      setWin(null);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: LUCKY_WINS_QUERY_KEY }),
  });

  const openWin = (target: LuckyWinTarget) => {
    confirm.reset();
    setWin(target);
  };

  const closeWin = () => {
    if (confirm.isPending) return;
    setWin(null);
    void queryClient.invalidateQueries({ queryKey: LUCKY_WINS_QUERY_KEY });
  };

  return {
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

type LuckyWinConfirm = ReturnType<typeof useLuckyWinConfirm>;

export { useLuckyWinConfirm };
export type { LuckyWinConfirm, LuckyWinTarget };
