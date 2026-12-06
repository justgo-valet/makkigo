"use client";

import LuckyPrizeList from "@/features/luckyScratch/components/LuckyPrizeList";
import LuckyRules from "@/features/luckyScratch/components/LuckyRules";
import LuckyTabList, {
  luckyPanelId,
  luckyTabId,
} from "@/features/luckyScratch/components/LuckyTabList";
import LuckyWinList from "@/features/luckyScratch/components/LuckyWinList";
import LuckyWinSheets from "@/features/luckyScratch/components/LuckyWinSheets";
import { useLuckyScratchPage } from "@/features/luckyScratch/hooks/useLuckyScratchPage";
import { formatLuckyEndDate } from "@/features/luckyScratch/luckyFormat";

const NO_EVENT = "지금 진행 중인 행운 스크래치가 없어요";

// 행운 스크래치 화면(/lucky-scratch): 이벤트 요약 · 경품 / 내 당첨 / 유의사항
export default function LuckyScratchPage() {
  const page = useLuckyScratchPage();
  const { event, tab } = page;

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pt-2 pb-6 [&>*]:shrink-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-(--base-color)">행운 스크래치</h1>
        {event && (
          <>
            <p className="text-sm break-keep text-(--tertiary-color)">
              {event.title} ·{" "}
              <span className="tabular-nums">{formatLuckyEndDate(event.endsAt)}까지</span>
            </p>
            <p className="text-sm font-medium text-(--base-color)">같은 그림 3개가 나오면 당첨!</p>
          </>
        )}
        {!event && !page.isEventLoading && (
          <p className="text-sm text-(--tertiary-color)">{NO_EVENT}</p>
        )}
      </div>

      <LuckyTabList selected={tab} onSelect={page.selectTab} />

      {tab && (
        <div
          id={luckyPanelId(tab)}
          role="tabpanel"
          aria-labelledby={luckyTabId(tab)}
          tabIndex={0}
          className="focus-visible:outline-2 focus-visible:outline-primary"
        >
          {tab === "wins" && <LuckyWinList wins={page.wins} onOpenWin={page.winConfirm.openWin} />}
          {tab !== "wins" && !event && (
            <p className="py-8 text-center text-sm text-(--tertiary-color)">{NO_EVENT}</p>
          )}
          {tab === "prizes" && event && <LuckyPrizeList event={event} />}
          {tab === "rules" && event && <LuckyRules event={event} rules={page.rules} />}
        </div>
      )}

      <LuckyWinSheets confirm={page.winConfirm} />
    </div>
  );
}
