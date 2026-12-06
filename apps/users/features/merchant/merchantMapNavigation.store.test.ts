import { beforeEach, describe, expect, it } from "vitest";

import {
  clearPendingArrival,
  markMerchantMapFromHome,
  peekPendingArrival,
  requestArrivalConfirm,
  resetMerchantMapEntry,
  setDetailFromMap,
  stepsBackToHome,
} from "./merchantMapNavigation.store";

describe("merchantMapNavigation", () => {
  beforeEach(() => {
    resetMerchantMapEntry();
    clearPendingArrival();
  });

  it("주소로 바로 열었으면 몇 칸인지 모름", () => {
    expect(stepsBackToHome("map")).toBeNull();
    setDetailFromMap(true);
    expect(stepsBackToHome("detail")).toBeNull();
  });

  it("홈 → 지도면 1칸, 홈 → 지도 → 업체 정보면 2칸", () => {
    markMerchantMapFromHome();
    expect(stepsBackToHome("map")).toBe(1);
    expect(stepsBackToHome("detail")).toBeNull();
    setDetailFromMap(true);
    expect(stepsBackToHome("detail")).toBe(2);
  });

  it("홈에 오면 들어온 길을 잊음", () => {
    markMerchantMapFromHome();
    setDetailFromMap(true);
    resetMerchantMapEntry();
    expect(stepsBackToHome("detail")).toBeNull();
  });

  it("도착 확인을 띄울 업체를 남겼다가 지움", () => {
    const merchant = { id: 1, name: "청담 한우 다이닝", address: "서울 강남구 도산대로 412" };
    requestArrivalConfirm(merchant);
    expect(peekPendingArrival()).toEqual(merchant);
    clearPendingArrival();
    expect(peekPendingArrival()).toBeNull();
  });
});
