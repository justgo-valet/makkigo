import { describe, expect, it } from "vitest";

import { findPlateNumber, parseSpokenPlateNumber } from "./plateText";

describe("findPlateNumber", () => {
  it("읽은 글자에서 번호판 번호만 찾고, 두 줄 번호판은 이어 붙여 찾는다", () => {
    expect(findPlateNumber(["SONATA", "62가 3214"])).toBe("62가3214");
    expect(findPlateNumber(["서울 12", "바 3456"])).toBe("12바3456");
    expect(findPlateNumber(["SONATA"])).toBeNull();
  });
});

describe("parseSpokenPlateNumber", () => {
  it("숫자 · 한 자리씩 읽은 말 · 자릿수로 읽은 말을 번호로 바꾼다", () => {
    expect(parseSpokenPlateNumber("62가 3214")).toBe("62가3214");
    expect(parseSpokenPlateNumber("육이 오 삼이일사")).toBe("62오3214");
    expect(parseSpokenPlateNumber("육십이 가 삼천이백십사")).toBe("62가3214");
    expect(parseSpokenPlateNumber("삼이일사")).toBe("3214");
    expect(parseSpokenPlateNumber("3214")).toBe("3214");
    expect(parseSpokenPlateNumber("삼천이백십사")).toBe("3214");
    expect(parseSpokenPlateNumber("잘 모르겠어요")).toBeNull();
  });
});
