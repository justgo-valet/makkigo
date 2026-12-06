import Link from "next/link";

import { formatLuckyEndDate } from "@/features/luckyScratch/luckyFormat";
import { luckyScratchHref } from "@/features/luckyScratch/luckyTabs";

import type { CurrentLuckyEvent } from "@/libs/luckyScratch/contracts/luckyScratch";

// 티켓 화면 위쪽의 가는 띠: 이벤트가 진행 중일 때만, 누르면 행운 스크래치 화면
export default function LuckyEventBar({ event }: Readonly<{ event: CurrentLuckyEvent }>) {
  return (
    <Link
      href={luckyScratchHref()}
      className="flex items-center gap-2 rounded-xl bg-(--surface-color) px-3.5 py-2.5 text-sm"
    >
      <span aria-hidden="true">🎁</span>
      <span className="min-w-0 flex-1 truncate text-(--base-color)">
        행운 스크래치 진행 중
        <span className="text-(--tertiary-color) tabular-nums">
          {" "}
          · {formatLuckyEndDate(event.endsAt)}까지
        </span>
      </span>
      <span className="shrink-0 font-medium text-(--tertiary-color)">
        이벤트 안내<span aria-hidden="true"> ›</span>
      </span>
    </Link>
  );
}
