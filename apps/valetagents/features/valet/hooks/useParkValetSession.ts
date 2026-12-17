"use client";

import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { parkValetSession } from "../apis/parkValetSession";
import { valetSessionsQueryKey } from "./useValetSessions";

const PARK_ERROR_MESSAGE = "주차 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

interface UseParkValetSessionOptions {
  staffId: number;
  onParked: () => void;
}

const useParkValetSession = ({ staffId, onParked }: UseParkValetSessionOptions) => {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (sessionId: number) => parkValetSession(sessionId),
    retry: false,
    networkMode: "always",
    onSuccess: () => {
      track("Vehicle Parked");
      onParked();
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: valetSessionsQueryKey(staffId) }),
  });

  return {
    park: (sessionId: number) => mutation.mutate(sessionId),
    isParking: mutation.isPending,
    errorMessage: mutation.error ? getErrorMessage(mutation.error, PARK_ERROR_MESSAGE) : null,
    resetError: mutation.reset,
  };
};

export { useParkValetSession };
