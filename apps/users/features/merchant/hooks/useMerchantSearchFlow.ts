import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isInApp } from "@/features/auth/appBridge";
import { useSelectedMerchantValue } from "@/features/merchant/hooks/useSelectedMerchantValue";
import {
  clearPendingArrival,
  peekPendingArrival,
} from "@/features/merchant/merchantMapNavigation.store";
import { useMerchantSearchMemory } from "@/features/merchant/merchantSearchMemory.store";
import { useSelectedMerchant } from "@/features/merchant/selectedMerchant.store";
import { useMe } from "@/features/user/hooks/useMe";
import { useSendArrival } from "@/features/valet/hooks/useSendArrival";
import { merchantIdSchema } from "@/libs/merchant/contracts/merchantDetail";

import type { Merchant } from "@/libs/merchant/contracts/merchants";

const APP_BACK_EVENT = "makkigo:back";

type MerchantSearchStep = "search" | "merchantRequired" | "arrival" | "locationConsent";

const MERCHANT_PARAM = "merchant";

const useMerchantSearchFlow = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hasPushedDetailRef = useRef(false);
  // 업체 찾기 지도에서 고르고 돌아왔으면 바로 도착 확인 시트.
  const [mapPick] = useState(peekPendingArrival);
  const [step, setStep] = useState<MerchantSearchStep | null>(mapPick ? "arrival" : null);
  const [pickedMerchant, setPickedMerchant] = useState<Merchant | null>(mapPick);
  const selectMerchant = useSelectedMerchant((state) => state.selectMerchant);
  const selectedMerchant = useSelectedMerchantValue();
  const clearSearchMemory = useMerchantSearchMemory((state) => state.clear);
  const { data: me } = useMe();
  const arrival = useSendArrival(() => setStep(null));

  const parsedMerchantId = merchantIdSchema.safeParse(searchParams.get(MERCHANT_PARAM));
  const detailMerchantId =
    step === "search" && parsedMerchantId.success ? parsedMerchantId.data : null;

  const buildUrl = (merchantId: number | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (merchantId === null) params.delete(MERCHANT_PARAM);
    else params.set(MERCHANT_PARAM, String(merchantId));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const leaveDetail = () => {
    if (!searchParams.has(MERCHANT_PARAM)) return;
    if (hasPushedDetailRef.current) {
      hasPushedDetailRef.current = false;
      router.back();
      return;
    }
    window.history.replaceState(null, "", buildUrl(null));
  };

  useEffect(() => {
    if (mapPick) clearPendingArrival();
  }, [mapPick]);

  const handleAppBack = useEffectEvent((event: Event) => {
    event.preventDefault();
    leaveDetail();
  });
  const isDetailOpen = detailMerchantId !== null;

  useEffect(() => {
    if (!isDetailOpen) return;
    const listener = (event: Event) => handleAppBack(event);
    window.addEventListener(APP_BACK_EVENT, listener);
    return () => window.removeEventListener(APP_BACK_EVENT, listener);
  }, [isDetailOpen]);

  const viewMerchant = (merchant: Pick<Merchant, "id">) => {
    hasPushedDetailRef.current = true;
    window.history.pushState(null, "", buildUrl(merchant.id));
  };

  const open = () => {
    setStep("search");
  };

  const close = () => {
    if (arrival.isSending) return;
    arrival.resetError();
    leaveDetail();
    setStep(null);
  };

  const chooseMerchant = (merchant: Merchant) => {
    clearSearchMemory();
    leaveDetail();
    selectMerchant(merchant);
    setPickedMerchant(merchant);
    arrival.resetError();
    setStep("arrival");
  };

  const startArrival = () => {
    arrival.resetError();

    if (!selectedMerchant) {
      setStep("merchantRequired");
      return;
    }

    setPickedMerchant(selectedMerchant);
    setStep("arrival");
  };

  const sendArrival = () => {
    if (!pickedMerchant || arrival.isSending) return;

    if (!isInApp() || me?.locationAgreed) {
      arrival.send({ merchantId: pickedMerchant.id, usesLocation: isInApp() });
      return;
    }

    arrival.resetError();
    setStep("locationConsent");
  };

  const sendWithLocationConsent = (agreesToLocation: boolean) => {
    if (!pickedMerchant || arrival.isSending) return;

    arrival.send({
      merchantId: pickedMerchant.id,
      usesLocation: agreesToLocation,
      agreesToLocation,
    });
  };

  return {
    isSearchOpen: step === "search",
    isMerchantRequiredOpen: step === "merchantRequired",
    isArrivalOpen: step === "arrival",
    isLocationConsentOpen: step === "locationConsent",
    detailMerchantId,
    pickedMerchant,
    isSending: arrival.isSending,
    sendErrorMessage: arrival.errorMessage,
    open,
    close,
    viewMerchant,
    backToList: leaveDetail,
    chooseMerchant,
    startArrival,
    sendArrival,
    agreeLocationAndSend: () => sendWithLocationConsent(true),
    sendWithoutLocation: () => sendWithLocationConsent(false),
  };
};

export { useMerchantSearchFlow };
