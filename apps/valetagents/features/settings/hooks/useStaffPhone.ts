import { getErrorMessage } from "@makkigo/api-client";
import { useState } from "react";

import { apiClient } from "@/libs/common/api/apiClient";
import { staffPhoneNumberSchema } from "@/libs/staff/contracts/phone";

const FALLBACK_ERROR_MESSAGE = "휴대폰 번호를 저장하지 못했어요. 다시 시도해 주세요.";
const INVALID_MESSAGE = "010으로 시작하는 휴대폰 번호 11자리를 입력해 주세요.";

// 설정 · 행운 스크래치 당첨 안내에서 함께 쓴다. 저장 뒤 화면 갱신은 onSaved 가 맡는다.
const useStaffPhone = (staffPhone: string | null, onSaved: () => void) => {
  const [isOpen, setIsOpen] = useState(false);
  const [phone, setPhone] = useState(staffPhone ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const parsed = staffPhoneNumberSchema.safeParse(phone);

  return {
    isOpen,
    phone,
    hasPhone: Boolean(staffPhone),
    isSaving,
    errorMessage,
    canSave: phone.trim() !== "" && !isSaving && !(parsed.success && parsed.data === staffPhone),
    open: () => {
      setPhone(staffPhone ?? "");
      setErrorMessage(null);
      setIsOpen(true);
    },
    close: () => {
      if (!isSaving) setIsOpen(false);
    },
    change: (value: string) => setPhone(value.replace(/[^\d\s-]/g, "")),
    save: async () => {
      if (isSaving) return;
      if (!parsed.success) {
        setErrorMessage(INVALID_MESSAGE);
        return;
      }
      setIsSaving(true);
      setErrorMessage(null);
      try {
        await apiClient.patch("staff/me/phone-number", { json: { phoneNumber: parsed.data } });
        setIsOpen(false);
        onSaved();
      } catch (error) {
        setErrorMessage(getErrorMessage(error, FALLBACK_ERROR_MESSAGE));
      } finally {
        setIsSaving(false);
      }
    },
  };
};

export { useStaffPhone };
