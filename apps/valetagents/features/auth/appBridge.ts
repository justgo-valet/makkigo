interface MakkigoAppChannel { postMessage: (message: string) => void }

const PUSH_TOKEN_EVENT = "makkigo:push-token";
const APP_BACK_EVENT = "makkigo:back";
const INPUT_SUPPORT_EVENT = "makkigo:input-support";
const TEXT_SCAN_EVENT = "makkigo:text-scan";
const SPEECH_EVENT = "makkigo:speech";
const LOCATION_EVENT = "makkigo:location";
const LOCATION_TIMEOUT_MS = 15 * 1000;
const channel = () => (window as Window & { MakkigoApp?: MakkigoAppChannel }).MakkigoApp ?? null;
export const isInApp = () => channel() !== null;

interface AppPushToken {
  token: string;
  platform: "IOS" | "ANDROID";
}

interface AppPushState {
  pushToken: AppPushToken | null;
  isPermissionDenied: boolean;
  isUnavailable: boolean;
}

type PushTokenEventDetail = {
  token?: unknown;
  platform?: unknown;
  permission?: unknown;
};

const toAppPushState = (event: Event): AppPushState => {
  const detail = (event as CustomEvent<PushTokenEventDetail>).detail ?? {};
  const platform = detail.platform === "IOS" || detail.platform === "ANDROID" ? detail.platform : null;
  const token = typeof detail.token === "string" && detail.token.length > 0 ? detail.token : null;

  return {
    pushToken: token && platform ? { token, platform } : null,
    isPermissionDenied: detail.permission === "denied",
    isUnavailable: detail.permission === "unavailable",
  };
};

export const onAppPushToken = (listener: (state: AppPushState) => void) => {
  const handleEvent = (event: Event) => listener(toAppPushState(event));
  window.addEventListener(PUSH_TOKEN_EVENT, handleEvent);
  return () => window.removeEventListener(PUSH_TOKEN_EVENT, handleEvent);
};

export const onAppBack = (listener: () => void) => {
  const handleEvent = (event: Event) => {
    event.preventDefault();
    listener();
  };
  window.addEventListener(APP_BACK_EVENT, handleEvent);
  return () => window.removeEventListener(APP_BACK_EVENT, handleEvent);
};

export const askAppForPushToken = () => {
  channel()?.postMessage(JSON.stringify({ type: "requestPushToken" }));
};

export const openAppNotificationSettings = () => {
  channel()?.postMessage(JSON.stringify({ type: "openNotificationSettings" }));
};

/**
 * 상태바 글자색. `light` 는 흰 글자(어두운 배경), `dark` 는 검은 글자(밝은 배경).
 * 앱은 페이지를 새로 열 때마다 `dark` 로 되돌리므로, 어두운 화면이 켜질 때 `light` 를 보내고 벗어날 때 `dark` 로 돌려 둔다.
 */
export const setAppStatusBarStyle = (style: "light" | "dark") => {
  channel()?.postMessage(JSON.stringify({ type: "setStatusBarStyle", style }));
};

export const setAppAuthenticated = (authenticated: boolean) => {
  channel()?.postMessage(JSON.stringify({ type: "setAuthenticated", authenticated }));
};
export const openAppAuthSession = ({ url, returnUrl }: { url: string; returnUrl: string }) => {
  const absolute = (path: string) => new URL(path, window.location.origin).toString();
  channel()?.postMessage(JSON.stringify({
    type: "openAuthSession",
    url: absolute(url),
    returnUrl: absolute(returnUrl),
  }));
};

interface AppTextScan {
  status: "success" | "cancelled" | "denied" | "failed";
  lines: string[];
}

interface AppSpeech {
  status: "listening" | "partial" | "final" | "denied" | "failed";
  text: string;
}

const postToApp = (message: object) => channel()?.postMessage(JSON.stringify(message));

export const onAppInputSupport = (listener: () => void) => {
  window.addEventListener(INPUT_SUPPORT_EVENT, listener);
  postToApp({ type: "queryInputSupport" });
  return () => window.removeEventListener(INPUT_SUPPORT_EVENT, listener);
};

export const scanTextWithApp = () =>
  new Promise<AppTextScan>((resolve) => {
    window.addEventListener(
      TEXT_SCAN_EVENT,
      (event) => resolve((event as CustomEvent<AppTextScan>).detail),
      { once: true },
    );
    postToApp({ type: "scanText" });
  });

export const onAppSpeech = (listener: (speech: AppSpeech) => void) => {
  const handleEvent = (event: Event) => listener((event as CustomEvent<AppSpeech>).detail);
  window.addEventListener(SPEECH_EVENT, handleEvent);
  return () => window.removeEventListener(SPEECH_EVENT, handleEvent);
};

export const startAppSpeech = () => postToApp({ type: "startSpeech" });

export const stopAppSpeech = () => postToApp({ type: "stopSpeech" });

export const openAppSettings = () => postToApp({ type: "openAppSettings" });

type AppLocation =
  | { status: "located"; latitude: number; longitude: number; accuracy: number }
  | { status: "denied" | "unavailable" | "timeout" };

type LocationEventDetail = {
  latitude?: unknown;
  longitude?: unknown;
  accuracy?: unknown;
  permission?: unknown;
};

const toAppLocation = (event: Event): AppLocation => {
  const { latitude, longitude, accuracy, permission } = (event as CustomEvent<LocationEventDetail>).detail ?? {};
  if (typeof latitude === "number" && typeof longitude === "number") {
    return { status: "located", latitude, longitude, accuracy: typeof accuracy === "number" ? accuracy : 0 };
  }
  return { status: permission === "denied" ? "denied" : "unavailable" };
};

export const requestAppLocation = () =>
  new Promise<AppLocation>((resolve) => {
    const finish = (location: AppLocation) => {
      window.clearTimeout(timeoutId);
      window.removeEventListener(LOCATION_EVENT, handleEvent);
      resolve(location);
    };
    const handleEvent = (event: Event) => finish(toAppLocation(event));
    const timeoutId = window.setTimeout(() => finish({ status: "timeout" }), LOCATION_TIMEOUT_MS);
    window.addEventListener(LOCATION_EVENT, handleEvent);
    postToApp({ type: "requestLocation" });
  });

export type { AppLocation, AppPushState, AppPushToken };
