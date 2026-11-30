"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useQuery } from "@tanstack/react-query";

import { getValetSessions } from "../apis/getValetSessions";

import type { QueryKey } from "@tanstack/react-query";
import type { BoothValetSession, BoothValetSessionListResponse } from "../schemas/sessions";

const VALET_SESSIONS_POLL_INTERVAL_MS = 5_000;
const LIST_ERROR_MESSAGE = "차량 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";

const valetSessionsQueryKey = (staffId: number) => ["staff", staffId, "valet-sessions"] as const;

const useValetSessionsQuery = <T extends { items: BoothValetSession[] }>(
  queryKey: QueryKey,
  queryFn: (signal: AbortSignal) => Promise<T>,
  initialData: T,
  initialDataUpdatedAt: number,
) => {
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => queryFn(signal),
    initialData,
    initialDataUpdatedAt,
    retry: false,
    networkMode: "always",
    refetchInterval: VALET_SESSIONS_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const data = query.data as T;
  return {
    data,
    lists: {
      sessions: data.items,
      updatedAt: Math.max(query.dataUpdatedAt, query.errorUpdatedAt),
      errorMessage: query.isError ? getErrorMessage(query.error, LIST_ERROR_MESSAGE) : null,
    },
  };
};

interface UseValetSessionsOptions {
  staffId: number;
  initialData: BoothValetSessionListResponse;
  initialDataUpdatedAt: number;
}

const useValetSessions = ({ staffId, initialData, initialDataUpdatedAt }: UseValetSessionsOptions) => {
  const { data, lists } = useValetSessionsQuery(
    valetSessionsQueryKey(staffId),
    (signal) => getValetSessions(signal),
    initialData,
    initialDataUpdatedAt,
  );

  return {
    ...lists,
    completedCount: data.completedCount,
    notificationsEnabled: data.notificationsEnabled,
  };
};

export { valetSessionsQueryKey, useValetSessions };
