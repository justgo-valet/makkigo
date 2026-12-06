import { ppmToPercent } from "@/libs/luckyEvent/contracts";

import type { LuckyEventPhase } from "@/libs/luckyEvent/contracts";
import type { StatusBadgeProps } from "@/features/common/StatusBadge";

const PHASE_BADGE: Record<LuckyEventPhase, StatusBadgeProps> = {
  UPCOMING: { label: "시작 전", tone: "neutral" },
  LIVE: { label: "진행 중", tone: "success" },
  ENDED: { label: "끝남", tone: "warning" },
};

// <input type="datetime-local"> 은 시간대가 없으므로 한국 시간으로 읽고 쓴다
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const toKstInput = (value: Date | string) => new Date(new Date(value).getTime() + KST_OFFSET_MS).toISOString().slice(0, 16);
const fromKstInput = (value: string) => `${value}:00+09:00`;

const formatPercent = (ppm: number) => `${Number(ppmToPercent(ppm).toFixed(4)).toLocaleString("ko-KR", { maximumFractionDigits: 4 })}%`;

export { formatPercent, fromKstInput, PHASE_BADGE, toKstInput };
