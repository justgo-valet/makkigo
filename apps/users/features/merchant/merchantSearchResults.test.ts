import { describe, expect, it } from "vitest";

import { highlightName, rankSearchResults } from "./merchantSearchResults";

import type { MapMerchant } from "@/libs/merchant/contracts/merchantMap";

const mapMerchant = (id: number, latitude: number, longitude: number): MapMerchant => ({
  id,
  name: `스토어 ${id}`,
  address: "서울",
  addressDetail: null,
  latitude,
  longitude,
  photoUrl: null,
  feeRange: null,
});

const searched = [1, 2, 3, 4].map((id) => ({ id, name: `스토어 ${id}`, address: "서울" }));
const onMap = [
  mapMerchant(1, 37.53, 127.0),
  mapMerchant(3, 37.5, 127.0),
  mapMerchant(4, 37.51, 127.0),
];

describe("rankSearchResults", () => {
  it("지도에 있는 스토어를 가까운 순으로 앞에, 없는 스토어는 원래 순서로 뒤에", () => {
    const results = rankSearchResults(searched, onMap, { latitude: 37.5, longitude: 127.0 });

    expect(results.map(({ merchant }) => merchant.id)).toEqual([3, 4, 1, 2]);
    expect(results[0]?.distanceMeters).toBe(0);
    expect(results[3]).toEqual({ merchant: searched[1], mapMerchant: null, distanceMeters: null });
  });

  it("기준점이 없으면 순서 그대로, 거리 없이", () => {
    const results = rankSearchResults(searched, onMap, null);

    expect(results.map(({ merchant }) => merchant.id)).toEqual([1, 2, 3, 4]);
    expect(results.every(({ distanceMeters }) => distanceMeters === null)).toBe(true);
    expect(results[0]?.mapMerchant?.id).toBe(1);
  });
});

describe("highlightName", () => {
  it("검색어 일부에 맞은 곳을 나눔(대소문자 무시)", () => {
    expect(highlightName("스타벅스 Coffee", "coff")).toEqual({
      before: "스타벅스 ",
      match: "Coff",
      after: "ee",
    });
  });

  it("초성 · 섞인 글자도 서버 검색처럼 맞춤", () => {
    expect(highlightName("청담 스타벅스", "ㅅㅌㅂ")).toEqual({
      before: "청담 ",
      match: "스타벅",
      after: "스",
    });
    expect(highlightName("스타벅스", "스타ㅂ")).toEqual({
      before: "",
      match: "스타벅",
      after: "스",
    });
  });

  it("검색어가 없거나 맞지 않으면 그대로, 특수 문자는 글자로", () => {
    const none = { before: "을지 냉면", match: "", after: "" };
    expect(highlightName("을지 냉면", " ")).toEqual(none);
    expect(highlightName("을지 냉면", "갈비")).toEqual(none);
    expect(highlightName("A+ 주차", "a+")).toEqual({ before: "", match: "A+", after: " 주차" });
  });
});
