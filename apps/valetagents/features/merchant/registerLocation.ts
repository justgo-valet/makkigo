import { isInApp, requestAppLocation } from "@/features/auth/appBridge";

import type { AppLocation } from "@/features/auth/appBridge";
import type { RegisterLocation } from "@/libs/merchant/contracts/merchants";

const BROWSER_TIMEOUT_MS = 10 * 1000;

type LocationFailure = Exclude<AppLocation["status"], "located">;

const LOCATION_ERROR_MESSAGES: Record<LocationFailure, string> = {
  denied: "위치 권한을 허용해야 스토어에 등록할 수 있어요. 설정에서 위치 권한을 켜 주세요.",
  imprecise: "정확한 위치를 켜야 스토어에 등록할 수 있어요. 설정의 위치 권한에서 정확한 위치를 켜 주세요.",
  unavailable: "현재 위치를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.",
  timeout: "현재 위치를 확인하지 못했어요. 앱을 최신 버전으로 업데이트한 뒤 다시 시도해 주세요.",
};

const requestBrowserLocation = () =>
  new Promise<AppLocation>((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve({ status: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          status: "located",
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        }),
      (error) => resolve({ status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: BROWSER_TIMEOUT_MS, maximumAge: 0 },
    );
  });

const findRegisterLocation = async (): Promise<
  { ok: true; location: RegisterLocation } | { ok: false; reason: LocationFailure }
> => {
  const result = await (isInApp() ? requestAppLocation() : requestBrowserLocation());
  if (result.status !== "located") return { ok: false, reason: result.status };
  const { latitude, longitude, accuracy } = result;
  return { ok: true, location: { latitude, longitude, accuracy } };
};

export { LOCATION_ERROR_MESSAGES, findRegisterLocation };
export type { LocationFailure };
