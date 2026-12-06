import { create } from "zustand";

import type { Merchant } from "@/libs/merchant/contracts/merchants";

/**
 * 업체 찾기 지도에서 업체를 고른 뒤 홈으로 돌아갈 때 쓰는 기억(이 탭 메모리만, 저장하지 않음).
 * - `fromHome`: 홈에서 지도로 들어왔는지(홈이 바로 뒤에 있음)
 * - `detailFromMap`: 지도에서 업체 정보 페이지로 들어왔는지(지도가 바로 뒤에 있음)
 * - `pendingArrival`: 홈에 돌아가면 도착 확인 시트를 띄울 업체
 */
interface MerchantMapNavigationState {
  fromHome: boolean;
  detailFromMap: boolean;
  pendingArrival: Merchant | null;
}

const useMerchantMapNavigation = create<MerchantMapNavigationState>()(() => ({
  fromHome: false,
  detailFromMap: false,
  pendingArrival: null,
}));

/** 홈에 있을 때: 앞으로 들어갈 지도는 아직 홈에서 연 게 아님. */
const resetMerchantMapEntry = () =>
  useMerchantMapNavigation.setState({ fromHome: false, detailFromMap: false });

/** 홈에서 지도로 들어가기 직전 */
const markMerchantMapFromHome = () => useMerchantMapNavigation.setState({ fromHome: true });

/** 지도에 돌아왔을 때 · 지도에서 업체 정보로 들어가기 직전 */
const setDetailFromMap = (detailFromMap: boolean) =>
  useMerchantMapNavigation.setState({ detailFromMap });

/** 홈까지 몇 페이지 뒤로 가면 되는지. 모르면(주소를 바로 열었을 때) `null` → 홈으로 바꿔 넣는다. */
const stepsBackToHome = (from: "map" | "detail") => {
  const { fromHome, detailFromMap } = useMerchantMapNavigation.getState();
  if (!fromHome) return null;
  if (from === "map") return 1;
  return detailFromMap ? 2 : null;
};

const requestArrivalConfirm = (merchant: Merchant) =>
  useMerchantMapNavigation.setState({ pendingArrival: merchant });

const peekPendingArrival = () => useMerchantMapNavigation.getState().pendingArrival;

const clearPendingArrival = () => useMerchantMapNavigation.setState({ pendingArrival: null });

export {
  clearPendingArrival,
  markMerchantMapFromHome,
  peekPendingArrival,
  requestArrivalConfirm,
  resetMerchantMapEntry,
  setDetailFromMap,
  stepsBackToHome,
};
