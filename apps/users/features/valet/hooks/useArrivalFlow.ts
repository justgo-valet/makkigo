import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { isInApp } from "@/features/auth/appBridge";
import { useSelectedMerchantValue } from "@/features/merchant/hooks/useSelectedMerchantValue";
import {
  clearPendingArrival,
  markMerchantMapFromHome,
  peekPendingArrival,
  resetMerchantMapEntry,
} from "@/features/merchant/merchantMapNavigation.store";
import { useMe } from "@/features/user/hooks/useMe";
import { useSendArrival } from "@/features/valet/hooks/useSendArrival";

import type { Merchant } from "@/libs/merchant/contracts/merchants";

const MERCHANT_MAP_PATH = "/merchants";

type ArrivalStep = "merchantRequired" | "arrival" | "locationConsent";

/**
 * 홈의 도착 알림: 고른 업체가 없으면 업체 찾기 지도로 보내고, 있으면 도착 확인 → (위치 동의) → 보내기.
 * 지도에서 업체를 고르고 돌아왔으면 들어오자마자 도착 확인 시트를 띄운다.
 */
const useArrivalFlow = () => {
  const router = useRouter();
  const [mapPick] = useState(peekPendingArrival);
  const [step, setStep] = useState<ArrivalStep | null>(mapPick ? "arrival" : null);
  const [pickedMerchant, setPickedMerchant] = useState<Merchant | null>(mapPick);
  const selectedMerchant = useSelectedMerchantValue();
  const { data: me } = useMe();
  const arrival = useSendArrival(() => setStep(null));

  // 홈에 오면 업체 찾기 지도는 다음에 처음부터 연다. 지도에서 고른 업체의 도착 확인은 한 번만.
  useEffect(() => {
    resetMerchantMapEntry();
    if (mapPick) clearPendingArrival();
  }, [mapPick]);

  const openMerchantMap = () => {
    if (arrival.isSending) return;
    arrival.resetError();
    setStep(null);
    markMerchantMapFromHome();
    router.push(MERCHANT_MAP_PATH);
  };

  const close = () => {
    if (arrival.isSending) return;
    arrival.resetError();
    setStep(null);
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
    isMerchantRequiredOpen: step === "merchantRequired",
    isArrivalOpen: step === "arrival",
    isLocationConsentOpen: step === "locationConsent",
    pickedMerchant,
    isSending: arrival.isSending,
    sendErrorMessage: arrival.errorMessage,
    openMerchantMap,
    close,
    startArrival,
    sendArrival,
    agreeLocationAndSend: () => sendWithLocationConsent(true),
    sendWithoutLocation: () => sendWithLocationConsent(false),
  };
};

export { useArrivalFlow };
