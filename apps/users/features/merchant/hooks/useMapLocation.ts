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
 * - `locating` · `on` · `failed`: 위치를 받는 중 · 받음 · 못 받음(권한 거부, 15초 초과).
 *   한 번이라도 받았으면 다시 받다 실패해도 `on`(마지막 위치를 그대로 씀)
 */
type MapLocationStatus = "unavailable" | "off" | "locating" | "on" | "failed";

/**
 * 새로 받은 위치. `button` 이면 내 위치를 따라가는 중일 때 옮기고,
 * `auto`(들어올 때)면 사용자가 지도를 옮기지 않았을 때만 옮긴다.
 */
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

  const isLocatingRef = useRef(false);

  const locate = async (source: LocationFix["source"]) => {
    // 받는 중에 또 누르면 새로 묻지 않고 오는 위치를 쓴다.
    if (isLocatingRef.current) return;
    isLocatingRef.current = true;
    setRequestState("locating");
    const position = await requestAppLocation();
    isLocatingRef.current = false;
    if (!position) {
      setRequestState(sequenceRef.current > 0 ? "on" : "failed");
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

  /** 내 위치 버튼 · "내 위치 켜기". 동의했으면 위치를 새로 받고 `true`, 아니면 동의 시트를 연다. */
  const locateMe = () => {
    if (!available) return false;
    if (agreed) {
      void locate("button");
      return true;
    }
    setConsentErrorMessage(null);
    setIsConsentOpen(true);
    return false;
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
    /** 마지막으로 받은 내 위치(다시 받는 중에도 유지) */
    position: available && agreed ? (fix?.position ?? null) : null,
    locateMe,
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
