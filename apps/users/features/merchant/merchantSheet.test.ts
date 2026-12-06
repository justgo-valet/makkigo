import { describe, expect, it } from "vitest";

import { clampSheetHeight, nextSnapOnTap, settleSnap, sheetHeights } from "./merchantSheet";

describe("sheetHeights", () => {
  it("390×844 화면: 접힘 120 + 안전 영역, 중간은 절반, 펼침은 검색칸 아래까지", () => {
    expect(sheetHeights({ containerHeight: 844, expandedTop: 80, bottomInset: 34 })).toEqual({
      collapsed: 154,
      middle: 422,
      expanded: 764,
    });
  });

  it("아주 낮은 화면에서도 접힘 ≤ 중간 ≤ 펼침", () => {
    const heights = sheetHeights({ containerHeight: 300, expandedTop: 80, bottomInset: 0 });
    expect(heights.collapsed).toBeLessThanOrEqual(heights.middle);
    expect(heights.middle).toBeLessThanOrEqual(heights.expanded);
  });
});

describe("settleSnap", () => {
  const heights = { collapsed: 150, middle: 420, expanded: 760 };

  it("천천히 놓으면 가장 가까운 높이", () => {
    expect(settleSnap(heights, 250, 0)).toBe("collapsed");
    expect(settleSnap(heights, 500, 0)).toBe("middle");
    expect(settleSnap(heights, 650, 0)).toBe("expanded");
  });

  it("빠르게 위로 튕기면 다음 칸", () => {
    expect(settleSnap(heights, 440, 1.5)).toBe("expanded");
  });

  it("빠르게 아래로 튕기면 아래 칸", () => {
    expect(settleSnap(heights, 400, -1.5)).toBe("collapsed");
  });
});

describe("nextSnapOnTap · clampSheetHeight", () => {
  it("손잡이를 누르면 중간과 펼침을 오감", () => {
    expect(nextSnapOnTap("collapsed")).toBe("middle");
    expect(nextSnapOnTap("middle")).toBe("expanded");
    expect(nextSnapOnTap("expanded")).toBe("middle");
  });

  it("끌어도 접힘 ~ 펼침 사이", () => {
    const heights = { collapsed: 150, middle: 420, expanded: 760 };
    expect(clampSheetHeight(heights, 10)).toBe(150);
    expect(clampSheetHeight(heights, 900)).toBe(760);
  });
});
