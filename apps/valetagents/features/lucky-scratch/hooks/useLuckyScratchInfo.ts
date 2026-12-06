"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";

import { useStaffPhone } from "@/features/settings/hooks/useStaffPhone";

import { luckyScratchHref, resolveLuckyTab } from "../luckyTabs";

import { useCurrentLuckyEvent, useLuckyWins } from "./luckyQueries";

import type { LuckyTab } from "../luckyTabs";
import type { CurrentLuckyEventResponse } from "@/libs/luckyScratch/contracts";

interface UseLuckyScratchInfoOptions {
  staffId: number;
  initialEvent: CurrentLuckyEventResponse;
  initialDataUpdatedAt: number;
}

// 행운 스크래치 화면: 이벤트 요약 · 경품 / 내 당첨 / 유의사항 탭 · 연락받을 번호 등록
const useLuckyScratchInfo = ({ staffId, initialEvent, initialDataUpdatedAt }: UseLuckyScratchInfoOptions) => {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const current = useCurrentLuckyEvent(staffId, initialEvent, initialDataUpdatedAt);
  const event = current.data.event;
  const tab = resolveLuckyTab(searchParams.get("tab"), event !== null);
  const wins = useLuckyWins(staffId, tab === "wins");
  const phoneForm = useStaffPhone(wins.data?.phone ?? null, () => {
    void queryClient.invalidateQueries({ queryKey: ["staff", staffId, "lucky-scratch"] });
  });

  return {
    event,
    tab,
    // 탭은 주소에 남겨 새로 고침해도 같은 탭이 열리게(기록은 쌓지 않음)
    selectTab: (next: LuckyTab) => window.history.replaceState(null, "", luckyScratchHref(next)),
    wins,
    phoneForm,
  };
};

export { useLuckyScratchInfo };
