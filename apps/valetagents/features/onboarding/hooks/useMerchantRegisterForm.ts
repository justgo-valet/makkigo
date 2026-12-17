"use client";

import { track } from "@makkigo/analytics";
import { getErrorMessage } from "@makkigo/api-client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { registerMerchant } from "@/features/merchant/apis/merchants";
import { useBankAccountFields } from "@/features/settings/hooks/useBankAccountFields";
import { useFeePolicyFields } from "@/features/settings/hooks/useFeePolicyFields";
import { isWorkTime } from "@/libs/staff/workTime";

import type { StaffProfile } from "../components/OnboardingShell";
import type { WorkTimeField } from "@/features/settings/components/WorkTimeFields";
import type { RegisterLocation } from "@/libs/merchant/contracts/merchants";

const REGISTER_ERROR_MESSAGE = "스토어에 등록하지 못했어요. 잠시 후 다시 시도해 주세요.";

const useMerchantRegisterForm = (merchantIds: number[], profile: StaffProfile) => {
  const router = useRouter();
  const [name, setName] = useState(profile.name ?? "");
  const [workTime, setWorkTime] = useState({ start: profile.workStartTime, end: profile.workEndTime });
  const bank = useBankAccountFields(profile.bankAccount);
  const fee = useFeePolicyFields(profile.feePolicy);
  const mutation = useMutation({
    mutationFn: registerMerchant,
    retry: false,
    onSuccess: () => {
      track("Store Registered", { from: "onboarding" });
      router.replace("/");
      router.refresh();
    },
  });

  const trimmedName = name.trim();
  const { start, end } = workTime;
  const hasWorkTime = isWorkTime(start) && isWorkTime(end) && start !== end;
  const canSubmit =
    trimmedName !== "" &&
    hasWorkTime &&
    bank.filled &&
    fee.policy !== null &&
    !mutation.isPending &&
    !mutation.isSuccess;

  return {
    name,
    changeName: (value: string) => {
      mutation.reset();
      setName(value);
    },
    workTime,
    changeWorkTime: (field: WorkTimeField, value: string) => {
      mutation.reset();
      setWorkTime((current) => ({ ...current, [field]: value }));
    },
    bank,
    fee: {
      ...fee,
      change: (...args: Parameters<typeof fee.change>) => {
        mutation.reset();
        fee.change(...args);
      },
    },
    canSubmit,
    isSaving: mutation.isPending || mutation.isSuccess,
    errorMessage: mutation.error ? getErrorMessage(mutation.error, REGISTER_ERROR_MESSAGE) : null,
    submit: (location: RegisterLocation) => {
      const feePolicy = fee.policy;
      if (!canSubmit || !start || !end || !feePolicy) return;
      const bankAccount = {
        bankName: bank.values.bankName.trim(),
        accountNumber: bank.values.accountNumber.trim(),
        accountHolder: bank.values.accountHolder.trim(),
      };
      const { bankAccount: saved } = profile;
      const unchanged =
        saved !== null &&
        saved.bankName === bankAccount.bankName &&
        saved.accountNumber === bankAccount.accountNumber &&
        saved.accountHolder === bankAccount.accountHolder;
      const savedFee = profile.feePolicy;
      const feeUnchanged =
        savedFee !== null &&
        savedFee.baseMinutes === feePolicy.baseMinutes &&
        savedFee.baseFee === feePolicy.baseFee &&
        savedFee.extraUnitMinutes === feePolicy.extraUnitMinutes &&
        savedFee.extraUnitFee === feePolicy.extraUnitFee;
      mutation.mutate({
        merchantIds,
        name: trimmedName,
        workStartTime: start,
        workEndTime: end,
        ...(!unchanged && { bankAccount }),
        ...(!feeUnchanged && { feePolicy }),
        location,
      });
    },
  };
};

export { useMerchantRegisterForm };
