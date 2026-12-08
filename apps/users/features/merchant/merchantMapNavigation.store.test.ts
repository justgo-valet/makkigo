import { beforeEach, describe, expect, it } from "vitest";

import {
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
} from "./merchantMapNavigation.store";

const SAVED_VIEW = {
  center: { latitude: 37.52, longitude: 127.04 },
  level: 5,
  searched: { south: 37.51, west: 127.03, north: 37.53, east: 127.05 },
  isStart: false,
  startKind: "allMerchants" as const,
  selectedMerchantId: 3,
};

describe("merchantMapNavigation", () => {
  beforeEach(() => {
    resetMerchantMapEntry();
    clearPendingArrival();
  });

  it("주소로 바로 열었으면 몇 칸인지 모름", () => {
    expect(stepsBackToHome("map")).toBeNull();
    markDetailFromMap();
    expect(stepsBackToHome("detail")).toBeNull();
  });

  it("홈 → 지도면 1칸, 홈 → 지도 → 스토어 정보면 2칸", () => {
    markMerchantMapFromHome();
    expect(stepsBackToHome("map")).toBe(1);
    expect(stepsBackToHome("detail")).toBeNull();
    markDetailFromMap();
    expect(stepsBackToHome("detail")).toBe(2);
  });

  it("지도에 돌아오면 스토어 정보 · 검색은 뒤에 없음", () => {
    markMerchantMapFromHome();
    markDetailFromMap();
    markSearchFromMap(null);
    markMapShown();
    expect(stepsBackToHome("detail")).toBeNull();
    expect(useMerchantMapNavigation.getState().searchFromMap).toBe(false);
  });

  it("홈에 오면 들어온 길 · 보던 화면 · 검색 기억을 잊음", () => {
    markMerchantMapFromHome();
    markDetailFromMap();
    saveMapView(SAVED_VIEW);
    markSearchFromMap({ point: SAVED_VIEW.center, isMyLocation: false });
    focusOnMap({ kind: "merchant", merchantId: 3 });
    setSearchKeyword("스타");
    resetMerchantMapEntry();
    expect(useMerchantMapNavigation.getState().searchKeyword).toBe("");
    expect(stepsBackToHome("detail")).toBeNull();
    expect(useMerchantMapNavigation.getState().searchOrigin).toBeNull();
    expect(takeMapEntry()).toEqual({ focus: null, savedView: null });
  });

  it("검색에서 고른 것은 한 번만, 보던 화면은 계속", () => {
    saveMapView(SAVED_VIEW);
    focusOnMap({ kind: "merchants", merchantIds: [1, 2] });
    expect(takeMapEntry()).toEqual({
      focus: { kind: "merchants", merchantIds: [1, 2] },
      savedView: SAVED_VIEW,
    });
    expect(takeMapEntry()).toEqual({ focus: null, savedView: SAVED_VIEW });
  });

  it("도착 확인을 띄울 스토어를 남겼다가 지움", () => {
    const merchant = { id: 1, name: "청담 한우 다이닝", address: "서울 강남구 도산대로 412" };
    requestArrivalConfirm(merchant);
    expect(peekPendingArrival()).toEqual(merchant);
    resetMerchantMapEntry();
    expect(peekPendingArrival()).toEqual(merchant);
    clearPendingArrival();
    expect(peekPendingArrival()).toBeNull();
  });
});
