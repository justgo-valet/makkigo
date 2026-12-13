import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { BANKS, findBank, getBankLogoSrc } from "./banks";

describe("BANKS", () => {
  it("이름이 겹치지 않고 계좌 정보 제한(20자)을 넘지 않는다", () => {
    expect(new Set(BANKS.map((bank) => bank.name)).size).toBe(BANKS.length);
    expect(BANKS.every((bank) => bank.name.length >= 1 && bank.name.length <= 20)).toBe(true);
  });

  it("주요 시중·인터넷·지방은행을 모두 담고 있다", () => {
    const names = BANKS.map((bank) => bank.name);

    for (const name of [
      "KB국민은행",
      "신한은행",
      "우리은행",
      "하나은행",
      "NH농협은행",
      "IBK기업은행",
      "카카오뱅크",
      "케이뱅크",
      "토스뱅크",
    ]) {
      expect(names).toContain(name);
    }
  });
});

describe("getBankLogoSrc", () => {
  it("로고가 있으면 경로를, 없으면 null 을 준다", () => {
    expect(getBankLogoSrc(findBank("KB국민은행")!)).toBe("/icons/banks/kb.png");
    expect(getBankLogoSrc(findBank("부산은행")!)).toBe("/icons/banks/busan.svg");
    expect(getBankLogoSrc(findBank("우체국")!)).toBeNull();
  });
});

describe("logo files", () => {
  it("목록에 적힌 로고 파일이 모두 public 에 있다", () => {
    for (const bank of BANKS) {
      const src = getBankLogoSrc(bank);
      if (src) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    }
  });
});

describe("findBank", () => {
  it("저장된 은행명으로 찾고, 없으면 undefined", () => {
    expect(findBank(" 신한은행 ")?.name).toBe("신한은행");
    expect(findBank("없는은행")).toBeUndefined();
  });
});
