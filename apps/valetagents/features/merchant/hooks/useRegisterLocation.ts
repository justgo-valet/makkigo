"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { isInApp, openAppSettings } from "@/features/auth/appBridge";
import { recordLocationConsent } from "@/features/consent/apis/recordLocationConsent";

import { LOCATION_ERROR_MESSAGES, findRegisterLocation } from "../registerLocation";

import type { LocationFailure } from "../registerLocation";
import type { RegisterLocation } from "@/libs/merchant/contracts/merchants";

type OnLocated = (location: RegisterLocation) => void;

const CONSENT_ERROR_MESSAGE = "위치기반서비스 동의를 저장하지 못했어요. 다시 시도해 주세요.";

const useRegisterLocation = (initialConsented: boolean) => {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const consented = initialConsented || agreed;
  const attempt = useRef(0);
  const [waiting, setWaiting] = useState<{ onLocated: OnLocated } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [failure, setFailure] = useState<LocationFailure | null>(null);
  const consent = useMutation({ mutationFn: recordLocationConsent, retry: false });

  useEffect(
    () => () => {
      attempt.current += 1;
    },
    [],
  );

  const locate = async (onLocated: OnLocated) => {
    const current = ++attempt.current;
    setFailure(null);
    setIsLocating(true);
    const result = await findRegisterLocation();
    if (current !== attempt.current) return;
    setIsLocating(false);
    if (result.ok) onLocated(result.location);
    else setFailure(result.reason);
  };

  return {
    run: (onLocated: OnLocated) => {
      if (isLocating) return;
      if (consented) void locate(onLocated);
      else setWaiting({ onLocated });
    },
    isLocating,
    errorMessage: failure ? LOCATION_ERROR_MESSAGES[failure] : null,
    canOpenSettings: (failure === "denied" || failure === "imprecise") && isInApp(),
    openSettings: openAppSettings,
    reset: () => {
      attempt.current += 1;
      setIsLocating(false);
      setFailure(null);
    },
    consentOpen: waiting !== null,
    isAgreeing: consent.isPending,
    consentErrorMessage: consent.error ? getErrorMessage(consent.error, CONSENT_ERROR_MESSAGE) : null,
    agree: () => {
      if (!waiting) return;
      consent.mutate(undefined, {
        onSuccess: () => {
          setAgreed(true);
          setWaiting(null);
          router.refresh();
          void locate(waiting.onLocated);
        },
      });
    },
    closeConsent: () => {
      if (consent.isPending) return;
      consent.reset();
      setWaiting(null);
    },
  };
};

type RegisterLocationState = ReturnType<typeof useRegisterLocation>;

export { useRegisterLocation };
export type { RegisterLocationState };
