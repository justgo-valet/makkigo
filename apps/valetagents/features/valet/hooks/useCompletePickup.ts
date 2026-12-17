"use client";

import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { completePickup } from "../apis/completePickup";
import { valetSessionsQueryKey } from "./useValetSessions";

const COMPLETE_ERROR_MESSAGE = "출차 완료로 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

interface UseCompletePickupOptions {
  staffId: number;
  onCompleted: () => void;
}

const useCompletePickup = ({ staffId, onCompleted }: UseCompletePickupOptions) => {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (sessionId: number) => completePickup(sessionId),
    retry: false,
    networkMode: "always",
    onSuccess: () => {
      track("Pickup Completed");
      onCompleted();
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: valetSessionsQueryKey(staffId) }),
  });

  return {
    complete: (sessionId: number) => mutation.mutate(sessionId),
    isCompleting: mutation.isPending,
    errorMessage: mutation.error ? getErrorMessage(mutation.error, COMPLETE_ERROR_MESSAGE) : null,
    resetError: mutation.reset,
  };
};

export { useCompletePickup };
