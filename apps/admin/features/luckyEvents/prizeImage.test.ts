import { describe, expect, it } from "vitest";

import { checkPrizeImageSize, fitPrizeImage } from "./prizeImage";

describe("fitPrizeImage", () => {
  it("가로로 긴 그림은 폭을 채우고 위아래를 비운다", () => {
    expect(fitPrizeImage(1000, 500)).toEqual({ x: 0, y: 128, width: 512, height: 256 });
  });
  it("세로로 긴 그림은 높이를 채우고 양옆을 비운다", () => {
    expect(fitPrizeImage(300, 600)).toEqual({ x: 128, y: 0, width: 256, height: 512 });
  });
  it("작은 정사각형은 칸에 맞게 키운다", () => {
    expect(fitPrizeImage(256, 256)).toEqual({ x: 0, y: 0, width: 512, height: 512 });
  });
});

describe("checkPrizeImageSize", () => {
  it("긴 변이 240px 미만이면 막는다", () => {
    expect(checkPrizeImageSize(239, 100)).toMatch("240px");
    expect(checkPrizeImageSize(240, 80)).toBeNull();
  });
});
