"use client";

import { useRouter } from "next/navigation";

import AppHeader from "@/components/layouts/AppHeader";
import PhoneSheet from "@/features/settings/components/PhoneSheet";

import { formatUntil } from "../formatters";
import { useLuckyScratchInfo } from "../hooks/useLuckyScratchInfo";

import { LuckyPrizeTable, LuckyRules, LuckyWins } from "./LuckyInfo";
import LuckyTabList, { luckyPanelId, luckyTabId } from "./LuckyTabList";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { CurrentLuckyEventResponse } from "@/libs/luckyScratch/contracts";

interface LuckyScratchInfoProps {
  staffId: number;
  menu: MenuAccess;
  initialEvent: CurrentLuckyEventResponse;
  initialDataUpdatedAt: number;
}

const NO_EVENT_MESSAGE = "지금 진행 중인 행운 스크래치가 없어요.";

// 행운 스크래치(/lucky-scratch): 이벤트 요약 · 경품 / 내 당첨 / 유의사항
export default function LuckyScratchInfo({ menu, ...options }: Readonly<LuckyScratchInfoProps>) {
  const router = useRouter();
  const page = useLuckyScratchInfo(options);
  const { event, tab } = page;
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.replace("/");
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col pb-6">
      <AppHeader menu={menu} onBack={goBack} />
      <h1 className="mt-4 text-xl font-bold text-(--base-color)">행운 스크래치</h1>
      {event ? (
        <>
          <p className="mt-1 text-sm break-keep text-(--tertiary-color)">
            {event.title} · <span className="tabular-nums">{formatUntil(event.endsAt)}</span>
          </p>
          <p className="mt-1 text-sm text-(--base-color)">
            같은 그림 3개가 나오면 당첨!
            {event.dailyLimit !== null && (
              <span className="ml-1 text-(--tertiary-color) tabular-nums">
                오늘 {event.todayUsed}/{event.dailyLimit}장
              </span>
            )}
          </p>
        </>
      ) : (
        <p className="mt-1 text-sm text-(--tertiary-color)">{NO_EVENT_MESSAGE}</p>
      )}

      <LuckyTabList selected={tab} onSelect={page.selectTab} className="mt-5" />

      <div
        id={luckyPanelId(tab)}
        role="tabpanel"
        aria-labelledby={luckyTabId(tab)}
        tabIndex={0}
        className="mt-4 focus-visible:outline-2 focus-visible:outline-primary"
      >
        {tab === "wins" && <LuckyWins wins={page.wins} onEditPhone={page.phoneForm.open} />}
        {tab !== "wins" && !event && (
          <p className="py-8 text-center text-sm text-(--tertiary-color)">{NO_EVENT_MESSAGE}</p>
        )}
        {tab === "prizes" && event && (
          <div className="flex flex-col gap-3">
            <p className="text-sm break-keep text-(--tertiary-color)">긁는 칸 한 번에 상품 하나까지 당첨될 수 있어요.</p>
            <LuckyPrizeTable event={event} />
          </div>
        )}
        {tab === "rules" && event && <LuckyRules event={event} />}
      </div>

      <PhoneSheet form={page.phoneForm} />
    </div>
  );
}
