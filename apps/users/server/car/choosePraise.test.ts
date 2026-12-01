import { describe, expect, it } from "vitest";

import { choosePraise } from "@/server/car/choosePraise";

const general = { message: "멋진 차, 멋진 안목이에요", brandId: null, modelId: null };
const brand = { message: "믿음직한 현대와 함께라 오늘도 든든해요", brandId: 1, modelId: null };
const model = { message: "오늘도 도로 위 주인공은 그랜저예요", brandId: 1, modelId: 3 };

describe("choosePraise", () => {
  it("차종 · 브랜드 문구가 있으면 그 안에서만 고른다", () => {
    const picked = [0, 0.5, 0.99].map((value) =>
      choosePraise([general, brand, model], () => value),
    );

    expect(picked).toEqual([brand.message, model.message, model.message]);
  });

  it("맞는 문구가 없으면 공통 문구에서 고른다", () => {
    expect(choosePraise([general], () => 0.5)).toBe(general.message);
    expect(choosePraise([], () => 0.5)).toBeNull();
  });
});
