import { Button, FieldError } from "@makkigo/ui";

import LuckyPrizeImage from "@/features/luckyScratch/components/LuckyPrizeImage";
import { DELIVERY_STATUS_LABELS, formatLuckyDateTime } from "@/features/luckyScratch/luckyFormat";

import type { LuckyScratchPageState } from "@/features/luckyScratch/hooks/useLuckyScratchPage";
import type { LuckyWinTarget } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";

// 내 당첨: 상품 · 시각 · 상태. 번호 확인 전이면 "번호 확인 전 ›" 으로 당첨 안내를 다시 연다
export default function LuckyWinList({
  wins,
  onOpenWin,
}: Readonly<{ wins: LuckyScratchPageState["wins"]; onOpenWin: (target: LuckyWinTarget) => void }>) {
  if (wins.errorMessage) {
    return (
      <div className="flex flex-col items-center gap-3 py-6">
        <FieldError>{wins.errorMessage}</FieldError>
        <Button variant="outline" onClick={wins.retry}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (wins.isLoading) return null;
  if (wins.items.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-(--tertiary-color)">아직 당첨 내역이 없어요</p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-black/5">
      {wins.items.map((item) => (
        <li key={item.scratchId} className="flex items-center gap-3 py-3">
          <LuckyPrizeImage prize={item.prize} size={48} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-bold text-(--base-color)">{item.prize.name}</span>
            <span className="text-xs tabular-nums text-(--tertiary-color)">
              {formatLuckyDateTime(item.createdAt)} · {DELIVERY_STATUS_LABELS[item.deliveryStatus]}
            </span>
          </span>
          {!item.phoneConfirmed && item.deliveryStatus === "PENDING" && (
            <button
              type="button"
              className="shrink-0 cursor-pointer rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-(--primary-color)"
              onClick={() => onOpenWin({ scratchId: item.scratchId, prize: item.prize })}
            >
              번호 확인 전 ›
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
