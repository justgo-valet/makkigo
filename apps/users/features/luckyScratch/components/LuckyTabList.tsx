import { LUCKY_TABS } from "@/features/luckyScratch/luckyTabs";

import type { LuckyTab } from "@/features/luckyScratch/luckyTabs";
import type { KeyboardEvent } from "react";

const tabId = (tab: LuckyTab) => `lucky-tab-${tab}`;
const panelId = (tab: LuckyTab) => `lucky-panel-${tab}`;

// 좌우 화살표 · Home · End 로 옆 탭을 고르고 그 탭으로 초점을 옮긴다
const nextTabFor = (key: string, current: LuckyTab): LuckyTab | null => {
  const count = LUCKY_TABS.length;
  const index = LUCKY_TABS.findIndex((tab) => tab.key === current);
  const targets: Record<string, number> = {
    ArrowRight: (index + 1) % count,
    ArrowLeft: (index + count - 1) % count,
    Home: 0,
    End: count - 1,
  };
  const target = targets[key];
  return target === undefined ? null : LUCKY_TABS[target].key;
};

// 경품 · 내 당첨 · 유의사항 탭(세그먼트 모양)
export default function LuckyTabList({
  selected,
  onSelect,
}: Readonly<{ selected: LuckyTab | null; onSelect: (tab: LuckyTab) => void }>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: LuckyTab) => {
    const next = nextTabFor(event.key, current);
    if (!next) return;
    event.preventDefault();
    onSelect(next);
    document.getElementById(tabId(next))?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="행운 스크래치 안내"
      className="flex rounded-xl bg-(--surface-color) p-1"
    >
      {LUCKY_TABS.map((tab) => {
        const isSelected = tab.key === selected;
        return (
          <button
            key={tab.key}
            id={tabId(tab.key)}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={panelId(tab.key)}
            tabIndex={isSelected || (selected === null && tab.key === LUCKY_TABS[0].key) ? 0 : -1}
            className={`flex-1 cursor-pointer rounded-lg py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary ${
              isSelected
                ? "bg-white font-bold text-(--base-color) shadow-xs"
                : "font-medium text-(--tertiary-color)"
            }`}
            onClick={() => onSelect(tab.key)}
            onKeyDown={(event) => handleKeyDown(event, tab.key)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export { panelId as luckyPanelId, tabId as luckyTabId };
