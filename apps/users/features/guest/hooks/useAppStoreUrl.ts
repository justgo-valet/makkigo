import { useSyncExternalStore } from "react";

import { isInApp } from "@/features/auth/appBridge";
import { getDevicePlatform } from "@/libs/device/getDevicePlatform";

const APP_STORE_URL = "https://apps.apple.com/kr/app/id6831286845";
const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.makkigo.user";

const subscribe = () => () => {};

const getStoreUrl = () => {
  if (isInApp()) return null;

  const isApple =
    getDevicePlatform(navigator.userAgent) === "ios" ||
    /Macintosh/i.test(navigator.userAgent);

  return isApple ? APP_STORE_URL : PLAY_STORE_URL;
};

const useAppStoreUrl = () =>
  useSyncExternalStore(subscribe, getStoreUrl, () => null);

export { useAppStoreUrl };
