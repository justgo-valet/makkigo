import { LUCKY_PPM_TOTAL } from "@/libs/luckyScratch/contracts/luckyScratch";

import type { LuckyDeliveryStatus } from "@/libs/luckyScratch/contracts/luckyScratch";

const KST = "Asia/Seoul";

const partsOf = (date: Date, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("ko-KR", { timeZone: KST, ...options })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );

// 끝 시각은 그 시각 전까지라서 0시에 끝나면 전날로 보여 준다: "12.31"
const formatLuckyEndDate = (endsAt: string) => {
  const parts = partsOf(new Date(new Date(endsAt).getTime() - 1), {
    month: "2-digit",
    day: "2-digit",
  });
  return `${parts.month}.${parts.day}`;
};

const formatLuckyDateTime = (iso: string) => {
  const parts = partsOf(new Date(iso), {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`;
};

// 1,000,000 = 100%. 소수 넷째 자리까지, 뒤의 0 은 지움
const formatProbability = (ppm: number) =>
  `${Number(((ppm / LUCKY_PPM_TOTAL) * 100).toFixed(4)).toLocaleString("ko-KR", {
    maximumFractionDigits: 4,
  })}%`;

const formatPrizeValue = (valueWon: number) => `${valueWon.toLocaleString("ko-KR")}원 상당`;

const DELIVERY_STATUS_LABELS: Record<LuckyDeliveryStatus, string> = {
  PENDING: "연락 대기",
  SENT: "보냄",
  UNREACHABLE: "연락 안 됨",
  CANCELLED: "취소",
};

const formatTicketFootnote = (ticketNumber: number | null, endsAt: string | null) =>
  [
    ticketNumber === null ? null : `No. ${String(ticketNumber).padStart(6, "0")}`,
    endsAt ? `${formatLuckyEndDate(endsAt)}까지` : null,
  ]
    .filter(Boolean)
    .join(" · ");

export {
  DELIVERY_STATUS_LABELS,
  formatLuckyDateTime,
  formatLuckyEndDate,
  formatPrizeValue,
  formatProbability,
  formatTicketFootnote,
};
