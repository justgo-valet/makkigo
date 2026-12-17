"use client";

import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { leaveMerchant, registerMerchant } from "../apis/merchants";
import { useRegisterLocation } from "./useRegisterLocation";

import type { MerchantSearchItem, MyMerchant } from "@/libs/merchant/contracts/merchants";

const ADD_ERROR_MESSAGE = "스토어를 추가하지 못했어요. 잠시 후 다시 시도해 주세요.";
const LEAVE_ERROR_MESSAGE = "등록을 해제하지 못했어요. 잠시 후 다시 시도해 주세요.";

const useMyMerchants = (staffId: number, locationConsented: boolean) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [selection, setSelection] = useState<MerchantSearchItem | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<MyMerchant | null>(null);
  const location = useRegisterLocation(locationConsented);

  const add = useMutation({
    mutationFn: registerMerchant,
    retry: false,
    onSuccess: () => {
      track("Store Registered", { from: "merchants" });
      setSelection(null);
      setAdding(false);
      void queryClient.invalidateQueries({ queryKey: ["staff", staffId, "merchant-search"] });
      router.refresh();
    },
  });
  const leave = useMutation({
    mutationFn: leaveMerchant,
    retry: false,
    onSuccess: () => {
      setLeaveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["staff", staffId, "merchant-search"] });
      router.refresh();
    },
  });

  return {
    adding,
    selection,
    startAdding: () => setAdding(true),
    goBack: () => {
      add.reset();
      location.reset();
      if (selection) setSelection(null);
      else setAdding(false);
    },
    select: (merchant: MerchantSearchItem) => {
      add.reset();
      location.reset();
      setSelection(merchant);
    },
    clearSelection: () => setSelection(null),
    location,
    add: (merchantId: number) => {
      add.reset();
      location.run((current) => add.mutate({ merchantIds: [merchantId], location: current }));
    },
    isAdding: add.isPending || location.isLocating,
    addErrorMessage: add.error ? getErrorMessage(add.error, ADD_ERROR_MESSAGE) : null,
    leaveTarget,
    openLeave: (merchant: MyMerchant) => {
      leave.reset();
      setLeaveTarget(merchant);
    },
    closeLeave: () => !leave.isPending && setLeaveTarget(null),
    leave: () => leaveTarget && leave.mutate(leaveTarget.id),
    isLeaving: leave.isPending,
    leaveErrorMessage: leave.error ? getErrorMessage(leave.error, LEAVE_ERROR_MESSAGE) : null,
  };
};

export { useMyMerchants };
