import { describe, expect, it } from "vitest";

import { describeLuckyRound, findTenseCell, initialLuckyRound, nextLuckyRound } from "./luckyScratchState";

import type { LuckyRound, LuckyScratchResult } from "./luckyScratchState";

const result = (attempt: number, outcome: LuckyScratchResult["outcome"], symbols: string[]): LuckyScratchResult => ({
  attempt,
  outcome,
  prizeId: outcome === "WIN" ? 7 : null,
  symbols,
});
const prizes = [{ id: 7, name: "치킨 기프티콘", imageUrl: null }];

describe("initialLuckyRound", () => {
  it("긁을 수 있으면 다음 시도의 새 금박", () => {
    expect(initialLuckyRound([], true)).toMatchObject({ attempt: 1, phase: "covered" });
    expect(initialLuckyRound([result(1, "RETRY", ["retry", "retry", "retry"])], true)).toMatchObject({
      attempt: 2,
      phase: "covered",
    });
  });

  it("긁을 수 없으면 마지막 결과를 그대로(다시 열어도 같은 그림), 결과도 없으면 닫힘", () => {
    const lose = result(2, "LOSE", ["car", "ticket", "car"]);
    expect(initialLuckyRound([lose, result(1, "RETRY", ["retry", "retry", "retry"])], false)).toEqual({
      attempt: 2,
      phase: "revealed",
      result: lose,
      revealed: [true, true, true],
      recovered: false,
    });
    expect(initialLuckyRound([], false)).toMatchObject({ phase: "closed" });
  });
});

describe("findTenseCell", () => {
  const scratching = (symbols: string[], revealed: [boolean, boolean, boolean]): LuckyRound => ({
    attempt: 1,
    phase: "scratching",
    result: result(1, "LOSE", symbols),
    revealed,
    recovered: false,
  });

  it("열린 두 칸이 같은 상품 · 한 번 더면 남은 칸", () => {
    expect(findTenseCell(scratching(["prize:7", "car", "prize:7"], [true, false, true]))).toEqual({
      index: 1,
      symbol: "prize:7",
    });
    expect(findTenseCell(scratching(["retry", "retry", "car"], [true, true, false]))?.symbol).toBe("retry");
  });

  it("꽝 그림 둘이 같거나 한 칸만 열렸으면 없음", () => {
    expect(findTenseCell(scratching(["car", "car", "ticket"], [true, true, false]))).toBeNull();
    expect(findTenseCell(scratching(["prize:7", "prize:7", "car"], [true, false, false]))).toBeNull();
  });
});

describe("describeLuckyRound", () => {
  const base = { flipped: false, closedReason: null, prizes, error: null };

  it("앞 · 뒷면 · 결과 · 닫힘 문구", () => {
    const covered = initialLuckyRound([], true);
    expect(describeLuckyRound({ ...base, round: covered }).text).toBe("티켓 뒷면에 행운 스크래치가 있어요");
    expect(describeLuckyRound({ ...base, round: covered, flipped: true }).text).toBe("같은 그림 3개가 나오면 당첨!");
    const won = initialLuckyRound([result(1, "WIN", ["prize:7", "prize:7", "prize:7"])], false);
    expect(describeLuckyRound({ ...base, round: won })).toEqual({ text: "당첨! 치킨 기프티콘", tone: "win" });
    const retry = initialLuckyRound([result(1, "RETRY", ["retry", "retry", "retry"])], false);
    expect(describeLuckyRound({ ...base, round: retry, closedReason: "ENDED" }).text).toBe("이벤트가 끝났어요");
    expect(describeLuckyRound({ ...base, round: initialLuckyRound([], false), closedReason: "SOLD_OUT" }).text).toBe(
      "상품이 모두 나갔어요",
    );
    expect(describeLuckyRound({ ...base, round: nextLuckyRound(2), error: "실패" }).text).toBe("실패");
  });
});
