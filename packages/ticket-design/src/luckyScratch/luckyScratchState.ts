// 긁는 카드의 화면 상태 계산(DOM 없이) → LuckyScratchCard

export type LuckyScratchOutcome = "WIN" | "RETRY" | "LOSE";

export type LuckyScratchResult = {
  attempt: number;
  outcome: LuckyScratchOutcome;
  prizeId: number | null;
  // 서버가 정한 그림 3개: `prize:{id}` · "retry" · "car" · "ticket" · "wheel" · "parking"
  symbols: string[];
};

export type LuckyScratchPrize = { id: number; name: string; imageUrl: string | null };

export type LuckyClosedReason = "ENDED" | "SOLD_OUT";

// 지금 뒷면에 놓인 칸 한 벌
// - covered: 금박만(아직 결과 없음) · pending: 처음 긁어 결과를 기다리는 중
// - scratching: 결과를 받아 긁는 중 · revealed: 세 칸 모두 열림 · closed: 칸 없음(이벤트 끝 · 소진)
export type LuckyRound = {
  attempt: number;
  phase: "covered" | "pending" | "scratching" | "revealed" | "closed";
  result: LuckyScratchResult | null;
  revealed: [boolean, boolean, boolean];
  // "한 번 더" 로 새로 덮인 금박이면 커지며 덮이는 연출
  recovered: boolean;
};

const ALL_COVERED: [boolean, boolean, boolean] = [false, false, false];
const ALL_REVEALED: [boolean, boolean, boolean] = [true, true, true];

// 처음 보일 칸: 긁을 수 있으면 다음 시도의 새 금박, 아니면 마지막 결과(다시 열어도 같은 그림), 둘 다 없으면 닫힘
export const initialLuckyRound = (results: LuckyScratchResult[], canScratch: boolean): LuckyRound => {
  const last = [...results].sort((left, right) => left.attempt - right.attempt).at(-1);
  const nextAttempt = !last ? 1 : last.outcome === "RETRY" ? last.attempt + 1 : null;
  if (canScratch && nextAttempt !== null) {
    return { attempt: nextAttempt, phase: "covered", result: null, revealed: ALL_COVERED, recovered: false };
  }
  if (last) return { attempt: last.attempt, phase: "revealed", result: last, revealed: ALL_REVEALED, recovered: false };
  return { attempt: 1, phase: "closed", result: null, revealed: ALL_COVERED, recovered: false };
};

export const nextLuckyRound = (attempt: number): LuckyRound => ({
  attempt,
  phase: "covered",
  result: null,
  revealed: ALL_COVERED,
  recovered: true,
});

const isMatchable = (symbol: string | undefined) => !!symbol && (symbol.startsWith("prize:") || symbol === "retry");

// 두 칸이 열렸고 같은 상품(또는 한 번 더)이면 남은 칸이 "마지막 칸만 맞으면"
export const findTenseCell = (round: LuckyRound): { index: number; symbol: string } | null => {
  if (!round.result || round.phase !== "scratching") return null;
  const open = round.revealed.flatMap((shown, index) => (shown ? [index] : []));
  if (open.length !== 2) return null;
  const [first, second] = open.map((index) => round.result!.symbols[index]);
  if (first !== second || !isMatchable(first)) return null;
  return { index: round.revealed.indexOf(false), symbol: first! };
};

export const prizeIdOfSymbol = (symbol: string) => {
  const match = /^prize:(\d+)$/.exec(symbol);
  return match ? Number(match[1]) : null;
};

export type LuckyMessage = { text: string; tone: "plain" | "tense" | "win" };

// 티켓 아래 상태 줄
export const describeLuckyRound = (input: {
  round: LuckyRound;
  flipped: boolean;
  closedReason: LuckyClosedReason | null;
  prizes: LuckyScratchPrize[];
  error: string | null;
}): LuckyMessage => {
  const { round, flipped, closedReason, prizes, error } = input;
  if (error) return { text: error, tone: "plain" };
  if (round.phase === "closed") {
    if (closedReason === "SOLD_OUT") return { text: "상품이 모두 나갔어요", tone: "plain" };
    if (closedReason === "ENDED") return { text: "이벤트가 끝났어요", tone: "plain" };
    return { text: "긁을 칸이 없어요", tone: "plain" };
  }
  if (round.phase === "revealed" && round.result) {
    if (round.result.outcome === "WIN") {
      const prize = prizes.find((item) => item.id === round.result!.prizeId);
      return { text: prize ? `당첨! ${prize.name}` : "당첨!", tone: "win" };
    }
    if (round.result.outcome === "RETRY") {
      if (closedReason === "ENDED") return { text: "이벤트가 끝났어요", tone: "plain" };
      if (closedReason === "SOLD_OUT") return { text: "상품이 모두 나갔어요", tone: "plain" };
      return { text: "한 번 더! 새 칸이 다시 덮여요", tone: "win" };
    }
    return { text: "아쉬워요. 다음 티켓에서 또 만나요", tone: "plain" };
  }
  if (round.phase === "pending" || round.phase === "scratching") {
    const tense = findTenseCell(round);
    if (tense) {
      return {
        text: tense.symbol === "retry" ? "마지막 칸만 맞으면 한 번 더!" : "마지막 칸만 맞으면 당첨!",
        tone: "tense",
      };
    }
    return { text: "계속 긁어 보세요", tone: "plain" };
  }
  return flipped
    ? { text: "같은 그림 3개가 나오면 당첨!", tone: "plain" }
    : { text: "티켓 뒷면에 행운 스크래치가 있어요", tone: "plain" };
};
