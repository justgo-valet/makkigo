import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import {
  useCurrentLuckyEvent,
  useLuckyWins,
} from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { useLuckyWinConfirm } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";
import { luckyScratchHref, resolveLuckyTab } from "@/features/luckyScratch/luckyTabs";
import { useLayout } from "@/stores/layout";

import type { LuckyTab } from "@/features/luckyScratch/luckyTabs";

const useLuckyScratchHeader = () => {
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

// 행운 스크래치 화면: 이벤트 요약 · 경품 / 내 당첨 / 유의사항 탭 · 당첨 안내(번호 확인)
const useLuckyScratchPage = () => {
  useLuckyScratchHeader();
  const searchParams = useSearchParams();
  const current = useCurrentLuckyEvent();
  const event = current.data?.event ?? null;
  const tabParam = searchParams.get("tab");
  // 주소에 탭이 없으면 이벤트를 불러온 뒤에 첫 탭을 정한다
  const tab = current.isPending && !tabParam ? null : resolveLuckyTab(tabParam, event !== null);
  const wins = useLuckyWins(tab === "wins");
  const winConfirm = useLuckyWinConfirm();

  return {
    event,
    isEventLoading: current.isPending,
    // 유의사항은 한 줄이 한 항목
    rules:
      event?.rulesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean) ?? [],
    tab,
    // 탭은 주소에 남겨 새로 고침 · 공유해도 같은 탭이 열리게(기록은 쌓지 않음)
    selectTab: (next: LuckyTab) => window.history.replaceState(null, "", luckyScratchHref(next)),
    wins: {
      items: wins.data?.wins ?? [],
      isLoading: wins.isPending,
      errorMessage: wins.isError ? "당첨 내역을 불러오지 못했어요." : null,
      retry: () => void wins.refetch(),
    },
    winConfirm,
  };
};

type LuckyScratchPageState = ReturnType<typeof useLuckyScratchPage>;

export { useLuckyScratchPage };
export type { LuckyScratchPageState };
