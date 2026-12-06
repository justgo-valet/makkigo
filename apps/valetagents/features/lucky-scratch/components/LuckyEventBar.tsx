import { cn } from "@makkigo/ui";
import Link from "next/link";

import { formatUntil } from "../formatters";
import { luckyScratchHref } from "../luckyTabs";

import type { CurrentLuckyEvent } from "@/libs/luckyScratch/contracts";

// 발렛 티켓 화면 위쪽의 가는 띠: 이벤트가 진행 중일 때만, 누르면 행운 스크래치 화면
export default function LuckyEventBar({ event, className }: Readonly<{ event: CurrentLuckyEvent; className?: string }>) {
  return (
    <Link
      href={luckyScratchHref()}
      className={cn("flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-slate-100", className)}
    >
      <span aria-hidden="true">🎁</span>
      {/* 좁은 화면에서도 기간 · 오늘 장수가 잘리지 않게 두 줄로 */}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-(--base-color)">행운 스크래치 진행 중</span>
        <span className="text-xs text-(--tertiary-color) tabular-nums">
          {formatUntil(event.endsAt)}
          {event.dailyLimit !== null && ` · 오늘 ${event.todayUsed}/${event.dailyLimit}장`}
        </span>
      </span>
      <span className="shrink-0 font-medium text-(--tertiary-color)">
        이벤트 안내<span aria-hidden="true"> ›</span>
      </span>
    </Link>
  );
}
