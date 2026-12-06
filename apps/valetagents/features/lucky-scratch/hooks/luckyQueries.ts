"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useQuery } from "@tanstack/react-query";

import { getCurrentLuckyEvent, getLuckyWins } from "../apis/luckyScratch";

import type { CurrentLuckyEventResponse } from "@/libs/luckyScratch/contracts";

// 서버에서 그린 값을 바로 다시 부르지 않게
const LUCKY_STALE_MS = 30_000;

const luckyQueryKey = (staffId: number, name: "tickets" | "current" | "wins") =>
  ["staff", staffId, "lucky-scratch", name] as const;

const useCurrentLuckyEvent = (staffId: number, initialEvent: CurrentLuckyEventResponse, initialDataUpdatedAt: number) =>
  useQuery({
    queryKey: luckyQueryKey(staffId, "current"),
    queryFn: ({ signal }) => getCurrentLuckyEvent(signal),
    initialData: initialEvent,
    initialDataUpdatedAt,
    staleTime: LUCKY_STALE_MS,
  });

// 내 당첨 내역 · 연락받을 번호
const useLuckyWins = (staffId: number, enabled: boolean) => {
  const wins = useQuery({
    queryKey: luckyQueryKey(staffId, "wins"),
    queryFn: ({ signal }) => getLuckyWins(signal),
    enabled,
  });
  return {
    data: wins.data ?? null,
    isLoading: wins.isPending && wins.fetchStatus !== "idle",
    errorMessage: wins.isError ? getErrorMessage(wins.error, "당첨 내역을 불러오지 못했어요.") : null,
  };
};

type LuckyWinsState = ReturnType<typeof useLuckyWins>;

export { LUCKY_STALE_MS, luckyQueryKey, useCurrentLuckyEvent, useLuckyWins };
export type { LuckyWinsState };
