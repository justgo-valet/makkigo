"use client";

import { useEffect, useEffectEvent } from "react";

import { onAppBack } from "@/features/auth/appBridge";

/** 열려 있는 동안 안드로이드 뒤로 가기를 받아 닫는다(페이지는 그대로). 시트 · 대화상자는 `AppBackHandler` 가 닫는다. */
const useCloseOnAppBack = (open: boolean, close: () => void) => {
  const handleBack = useEffectEvent(close);

  useEffect(() => {
    if (!open) return;

    return onAppBack(() => {
      handleBack();
      return true;
    });
  }, [open]);
};

export { useCloseOnAppBack };
