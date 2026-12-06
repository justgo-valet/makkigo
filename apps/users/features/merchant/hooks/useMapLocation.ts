import { getErrorMessage } from "@makkigo/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

import { isInApp, requestAppLocation } from "@/features/auth/appBridge";
import { recordConsents } from "@/features/consent/apis/recordConsents";
import { CONSENT_DOCUMENT_VERSION } from "@/features/consent/consentItems";
import { recordLocationUse } from "@/features/location/apis/recordLocationUse";
import { ME_QUERY_KEY, useMe } from "@/features/user/hooks/useMe";

import type { MapPoint } from "@/features/merchant/merchantMapArea";

/**
 * - `unavailable`: 내 위치를 쓰지 않음(스위치 꺼짐 · 앱 밖 브라우저). 버튼 · 안내 없음
 * - `off`: 주변 업체 찾기가 들어간 위치기반서비스 약관에 동의하지 않음. "내 위치 켜기"
 * - `locating` · `on` · `failed`: 위치를 받는 중 · 받음 · 못 받음(권한 거부, 15초 초과)
 */
type MapLocationStatus = "unavailable" | "off" | "locating" | "on" | "failed";

/** 새로 받은 위치. `source` 가 `button` 이면 지도를 꼭 옮기고, `auto` 면 사용자가 지도를 옮기지 않았을 때만. */
interface LocationFix {
  position: MapPoint;
  sequence: number;
  source: "auto" | "button";
}

const CONSENT_ERROR_MESSAGE = "동의를 저장하지 못했어요. 다시 시도해 주세요.";

const subscribeNothing = () => () => {};

const useMapLocation = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const inApp = useSyncExternalStore(subscribeNothing, isInApp, () => false);
  const { data: me } = useMe();
  const [requestState, setRequestState] = useState<"idle" | "locating" | "failed" | "on">("idle");
  const [fix, setFix] = useState<LocationFix | null>(null);
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [isAgreeing, setIsAgreeing] = useState(false);
  const [consentErrorMessage, setConsentErrorMessage] = useState<string | null>(null);
  const sequenceRef = useRef(0);
  const hasAutoLocatedRef = useRef(false);

  const available = enabled && inApp;
  // 도착 알림용으로만 동의한(옛 약관) 회원은 "내 위치 켜기"에서 다시 묻는다.
  const agreed = me?.nearbyLocationAgreed === true;

  const locate = async (source: LocationFix["source"]) => {
    setRequestState("locating");
    const position = await requestAppLocation();
    if (!position) {
      setRequestState("failed");
      return;
    }

    sequenceRef.current += 1;
    setFix({ position, sequence: sequenceRef.current, source });
    setRequestState("on");
    // 이용 사실 확인자료(좌표 없음). 기록이 실패해도 화면은 그대로 쓴다.
    recordLocationUse({ purpose: "NEARBY_MERCHANTS" }).catch((error: unknown) => {
      console.error("Failed to record location use", error);
    });
  };

  const locateOnEnter = useEffectEvent(() => {
    hasAutoLocatedRef.current = true;
    void locate("auto");
  });

  useEffect(() => {
    if (available && agreed && !hasAutoLocatedRef.current) locateOnEnter();
  }, [agreed, available]);

  const turnOn = () => {
    if (!available || requestState === "locating") return;
    if (agreed) {
      void locate("button");
      return;
    }
    setConsentErrorMessage(null);
    setIsConsentOpen(true);
  };

  const agreeAndLocate = async () => {
    if (isAgreeing) return;
    setIsAgreeing(true);
    setConsentErrorMessage(null);
    try {
      await recordConsents({
        documentVersion: CONSENT_DOCUMENT_VERSION,
        consents: [{ type: "LOCATION_BASED_SERVICE", agreed: true }],
      });
      hasAutoLocatedRef.current = true;
      await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      setIsConsentOpen(false);
      void locate("button");
    } catch (error) {
      setConsentErrorMessage(getErrorMessage(error, CONSENT_ERROR_MESSAGE));
    } finally {
      setIsAgreeing(false);
    }
  };

  const status: MapLocationStatus = (() => {
    if (!available) return "unavailable";
    if (requestState !== "idle") return requestState;
    // 내 정보를 받기 전에는 안내를 띄우지 않는다.
    if (!me) return "locating";
    return agreed ? "locating" : "off";
  })();

  return {
    status,
    fix,
    position: status === "on" ? (fix?.position ?? null) : null,
    turnOn,
    consentSheet: {
      open: isConsentOpen,
      isAgreeing,
      errorMessage: consentErrorMessage,
      agree: () => void agreeAndLocate(),
      close: () => {
        if (!isAgreeing) setIsConsentOpen(false);
      },
    },
  };
};

export { useMapLocation };
export type { LocationFix, MapLocationStatus };
