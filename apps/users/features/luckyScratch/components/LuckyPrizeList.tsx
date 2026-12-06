import LuckyPrizeImage from "@/features/luckyScratch/components/LuckyPrizeImage";
import { formatPrizeValue, formatProbability } from "@/features/luckyScratch/luckyFormat";

import type { CurrentLuckyEvent } from "@/libs/luckyScratch/contracts/luckyScratch";

// 경품: 상품마다 사진 · 이름 · 가액 · 수량 · 당첨 확률, 마지막 줄 "한 번 더"
export default function LuckyPrizeList({ event }: Readonly<{ event: CurrentLuckyEvent }>) {
  return (
    <ul className="flex flex-col divide-y divide-black/5">
      {event.prizes.map((prize) => (
        <li key={prize.id} className="flex items-center gap-3 py-3">
          <LuckyPrizeImage prize={prize} size={56} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-bold break-keep text-(--base-color)">{prize.name}</span>
            <span className="text-xs break-keep text-(--tertiary-color)">
              {formatPrizeValue(prize.valueWon)} · 총 {prize.totalQuantity.toLocaleString("ko-KR")}
              개 ·{" "}
              {prize.remainingQuantity > 0
                ? `${prize.remainingQuantity.toLocaleString("ko-KR")}개 남음`
                : "모두 나감"}
            </span>
            <span className="text-sm font-medium text-(--primary-color)">
              당첨 확률 {formatProbability(prize.probabilityPpm)}
            </span>
          </span>
        </li>
      ))}
      {event.retryProbabilityPpm > 0 && (
        <li className="flex flex-col gap-0.5 py-3">
          <span className="font-bold text-(--base-color)">한 번 더</span>
          <span className="text-sm break-keep text-(--tertiary-color)">
            같은 티켓에서 바로 한 번 더 긁어요 · 확률 {formatProbability(event.retryProbabilityPpm)}
          </span>
        </li>
      )}
    </ul>
  );
}
