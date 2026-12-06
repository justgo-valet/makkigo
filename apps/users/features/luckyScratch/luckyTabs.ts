// 행운 스크래치 화면(/lucky-scratch)의 탭: ?tab=prizes|wins|rules
const LUCKY_TABS = [
  { key: "prizes", label: "경품" },
  { key: "wins", label: "내 당첨" },
  { key: "rules", label: "유의사항" },
] as const;

type LuckyTab = (typeof LUCKY_TABS)[number]["key"];

const isLuckyTab = (value: unknown): value is LuckyTab =>
  LUCKY_TABS.some((tab) => tab.key === value);

// 주소에 탭이 없으면 진행 중인 이벤트가 있을 때 경품, 없으면 내 당첨
const resolveLuckyTab = (value: string | null | undefined, hasEvent: boolean): LuckyTab => {
  if (isLuckyTab(value)) return value;
  return hasEvent ? "prizes" : "wins";
};

const luckyScratchHref = (tab?: LuckyTab) => (tab ? `/lucky-scratch?tab=${tab}` : "/lucky-scratch");

export { LUCKY_TABS, luckyScratchHref, resolveLuckyTab };
export type { LuckyTab };
