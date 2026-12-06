// 이 기기에서 이미 본 긁는 칸(티켓 세션 id). 들썩임 · 앱 안 안내를 티켓마다 한 번만 보여 주려고 쓴다.
// 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 매번 처음 보는 것으로 친다.

const LUCKY_SEEN_KEYS = {
  peek: "makkigo:lucky-scratch:peeked",
  notice: "makkigo:lucky-scratch:noticed",
} as const;

type LuckySeenKind = keyof typeof LUCKY_SEEN_KEYS;

const MAX_SEEN = 200;

const readLuckySeen = (kind: LuckySeenKind): Set<number> => {
  if (typeof window === "undefined") return new Set();
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(LUCKY_SEEN_KEYS[kind]) ?? "[]");
    return new Set(
      Array.isArray(value) ? value.filter((id): id is number => Number.isInteger(id)) : [],
    );
  } catch {
    return new Set();
  }
};

const markLuckySeen = (kind: LuckySeenKind, sessionIds: number[]) => {
  if (sessionIds.length === 0) return;
  try {
    const seen = [...new Set([...readLuckySeen(kind), ...sessionIds])].slice(-MAX_SEEN);
    window.localStorage.setItem(LUCKY_SEEN_KEYS[kind], JSON.stringify(seen));
  } catch {
    // 저장하지 못하면 다음에 한 번 더 보일 뿐
  }
};

export { markLuckySeen, readLuckySeen };
