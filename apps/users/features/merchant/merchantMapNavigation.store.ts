import { create } from "zustand";

import type { MapArea, MapPoint, StartView } from "@/features/merchant/merchantMapArea";
import type { Merchant } from "@/libs/merchant/contracts/merchants";

/** 지도를 떠났다 돌아왔을 때(업체 정보 · 검색에서 뒤로) 그대로 보여줄 화면 */
interface SavedMapView {
  center: MapPoint;
  level: number;
  /** 목록을 만든 범위 */
  searched: MapArea;
  isStart: boolean;
  startKind: StartView["kind"] | null;
  selectedMerchantId: number | null;
}

/** 검색 화면에서 고른 것: 업체 하나(카드까지 띄움) 또는 검색 결과 전부 */
type MapFocus =
  | { kind: "merchant"; merchantId: number }
  | { kind: "merchants"; merchantIds: number[] };

/** 검색 결과를 가까운 순으로 놓을 기준점 */
interface SearchOrigin {
  point: MapPoint;
  /** 내 위치면 거리를 보이고, 아니면(지도 가운데) 순서에만 씀 */
  isMyLocation: boolean;
}

/**
 * 업체 찾기 지도 · 업체 정보 · 검색 사이를 오갈 때 쓰는 기억(이 탭 메모리만, 저장하지 않음).
 * - `fromHome`: 홈에서 지도로 들어왔는지(홈이 바로 뒤에 있음)
 * - `detailFromMap`: 지도(또는 지도에서 연 검색)에서 업체 정보 페이지로 들어왔는지(지도가 바로 뒤에 있음)
 * - `searchFromMap`: 지도에서 검색 화면으로 들어왔는지(지도가 바로 뒤에 있음)
 * - `pendingArrival`: 홈에 돌아가면 도착 확인 시트를 띄울 업체
 * - `savedView` · `pendingFocus` · `searchOrigin` · `searchKeyword`: 지도 화면 되살리기 · 검색에서 고른 것 ·
 *   검색 기준점 · 검색어(검색 화면을 다시 열어도 남음)
 */
interface MerchantMapNavigationState {
  fromHome: boolean;
  detailFromMap: boolean;
  searchFromMap: boolean;
  pendingArrival: Merchant | null;
  savedView: SavedMapView | null;
  pendingFocus: MapFocus | null;
  searchOrigin: SearchOrigin | null;
  searchKeyword: string;
}

const ENTRY_RESET = {
  fromHome: false,
  detailFromMap: false,
  searchFromMap: false,
  savedView: null,
  pendingFocus: null,
  searchOrigin: null,
  searchKeyword: "",
} satisfies Partial<MerchantMapNavigationState>;

const useMerchantMapNavigation = create<MerchantMapNavigationState>()(() => ({
  ...ENTRY_RESET,
  pendingArrival: null,
}));

/** 홈에 있을 때: 앞으로 들어갈 지도는 처음부터(들어온 길 · 보던 화면 · 검색 기억을 지움). */
const resetMerchantMapEntry = () => useMerchantMapNavigation.setState(ENTRY_RESET);

/** 홈에서 지도로 들어가기 직전 */
const markMerchantMapFromHome = () => useMerchantMapNavigation.setState({ fromHome: true });

/** 지도에 돌아왔을 때: 업체 정보 · 검색은 바로 뒤에 없음 */
const markMapShown = () =>
  useMerchantMapNavigation.setState({ detailFromMap: false, searchFromMap: false });

/** 지도(또는 지도에서 연 검색)에서 업체 정보로 들어가기 직전 */
const markDetailFromMap = () => useMerchantMapNavigation.setState({ detailFromMap: true });

/** 지도에서 검색 화면으로 들어가기 직전 */
const markSearchFromMap = (searchOrigin: SearchOrigin | null) =>
  useMerchantMapNavigation.setState({ searchFromMap: true, searchOrigin });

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

const saveMapView = (savedView: SavedMapView) => useMerchantMapNavigation.setState({ savedView });

const setSearchKeyword = (searchKeyword: string) =>
  useMerchantMapNavigation.setState({ searchKeyword });

/** 검색 화면에서: 지도에 돌아가면 이것을 보여줌 */
const focusOnMap = (pendingFocus: MapFocus) => useMerchantMapNavigation.setState({ pendingFocus });

/** 지도를 새로 그릴 때: 검색에서 고른 것(한 번만)과 보던 화면 */
const takeMapEntry = () => {
  const { pendingFocus, savedView } = useMerchantMapNavigation.getState();
  if (pendingFocus) useMerchantMapNavigation.setState({ pendingFocus: null });
  return { focus: pendingFocus, savedView };
};

export {
  clearPendingArrival,
  focusOnMap,
  markDetailFromMap,
  markMapShown,
  markMerchantMapFromHome,
  markSearchFromMap,
  peekPendingArrival,
  requestArrivalConfirm,
  resetMerchantMapEntry,
  saveMapView,
  setSearchKeyword,
  stepsBackToHome,
  takeMapEntry,
  useMerchantMapNavigation,
};
export type { MapFocus, SavedMapView, SearchOrigin };
