import { getErrorMessage } from "@makkigo/api-client";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiClient } from "@/libs/common/api/apiClient";
import { isWorkTime } from "@/libs/staff/workTime";

import { useBankAccountFields } from "./useBankAccountFields";
import { useFeePolicyFields } from "./useFeePolicyFields";

import type { WorkTimeField } from "../components/WorkTimeFields";
import type { BankAccount, FeePolicy } from "@/libs/staff/contracts/settings";

const useSave = (fallbackMessage: string) => {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return {
    isOpen,
    isSaving,
    errorMessage,
    open: () => {
      setErrorMessage(null);
      setIsOpen(true);
    },
    close: () => {
      if (!isSaving) setIsOpen(false);
    },
    save: async (request: () => Promise<unknown>) => {
      if (isSaving) return;
      setIsSaving(true);
      setErrorMessage(null);
      try {
        await request();
        setIsOpen(false);
        router.refresh();
      } catch (error) {
        setErrorMessage(getErrorMessage(error, fallbackMessage));
      } finally {
        setIsSaving(false);
      }
    },
  };
};

const useWorkTimeSetting = (initial: { start: string | null; end: string | null }) => {
  const sheet = useSave("근무 시간을 바꾸지 못했어요. 다시 시도해 주세요.");
  const [workTime, setWorkTime] = useState(initial);
  const { start, end } = workTime;
  const valid = isWorkTime(start) && isWorkTime(end) && start !== end;

  return {
    ...sheet,
    workTime,
    canSave: valid && !sheet.isSaving,
    open: () => {
      setWorkTime(initial);
      sheet.open();
    },
    change: (field: WorkTimeField, value: string) => setWorkTime((current) => ({ ...current, [field]: value })),
    save: () =>
      valid &&
      sheet.save(() => apiClient.put("staff/me/work-time", { json: { workStartTime: start, workEndTime: end } })),
  };
};

const useBankAccountSetting = (initial: BankAccount | null) => {
  const sheet = useSave("입금 계좌를 저장하지 못했어요. 다시 시도해 주세요.");
  const fields = useBankAccountFields(initial);

  return {
    ...sheet,
    fields,
    canSave: fields.filled && !sheet.isSaving,
    save: () =>
      fields.filled &&
      sheet.save(() =>
        apiClient.post("staff/me/bank-accounts", {
          json: {
            bankName: fields.values.bankName.trim(),
            accountNumber: fields.values.accountNumber.trim(),
            accountHolder: fields.values.accountHolder.trim(),
          },
        }),
      ),
  };
};

const useFeePolicySetting = (initial: FeePolicy | null) => {
  const sheet = useSave("발렛 요금을 저장하지 못했어요. 다시 시도해 주세요.");
  const fields = useFeePolicyFields(initial);
  const { policy } = fields;

  return {
    ...sheet,
    fields,
    canSave: policy !== null && !sheet.isSaving,
    open: () => {
      fields.reset();
      sheet.open();
    },
    save: () => policy && sheet.save(() => apiClient.post("staff/me/fee-policies", { json: policy })),
  };
};

export { useBankAccountSetting, useFeePolicySetting, useWorkTimeSetting };
