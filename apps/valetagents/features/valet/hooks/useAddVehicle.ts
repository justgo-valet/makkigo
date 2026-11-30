"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { addVehicle } from "../apis/addVehicle";
import { valetSessionsQueryKey } from "./useValetSessions";

import type { AddVehicleInput } from "../apis/addVehicle";

const ADD_ERROR_MESSAGE = "차량을 추가하지 못했어요. 잠시 후 다시 시도해 주세요.";

interface UseAddVehicleOptions {
  staffId: number;
  onAdded: (input: AddVehicleInput) => void;
}

const useAddVehicle = ({ staffId, onAdded }: UseAddVehicleOptions) => {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: addVehicle,
    retry: false,
    networkMode: "always",
    onSuccess: (_, input) => onAdded(input),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: valetSessionsQueryKey(staffId) }),
  });

  return {
    add: (input: AddVehicleInput) => mutation.mutate(input),
    isAdding: mutation.isPending,
    errorMessage: mutation.error ? getErrorMessage(mutation.error, ADD_ERROR_MESSAGE) : null,
    resetError: mutation.reset,
  };
};

export { useAddVehicle };
