import type { LuckyTicket, LuckyWin } from "@/libs/luckyScratch/contracts";

const PPM_PER_PERCENT = 10_000;
// 5만 원이 넘는 상품은 제세공과금(22%) 안내
const LUCKY_TAXABLE_VALUE_WON = 50_000;

// 1,000,000 ppm = 100%. 소수 넷째 자리까지, 뒤의 0 은 뺌
const formatProbability = (ppm: number) => `${Number((ppm / PPM_PER_PERCENT).toFixed(4))}%`;

const formatWon = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

const seoulParts = (iso: string) => {
  const at = new Date(Date.parse(iso) + SEOUL_OFFSET_MS);
  return {
    date: at.toISOString().slice(0, 10),
    month: at.getUTCMonth() + 1,
    day: at.getUTCDate(),
    weekday: WEEKDAYS[at.getUTCDay()],
    time: at.toISOString().slice(11, 16),
  };
};

// "12.6 (토) 14:32"
const formatDateTime = (iso: string) => {
  const { month, day, weekday, time } = seoulParts(iso);
  return `${month}.${day} (${weekday}) ${time}`;
};

// 끝 시각(포함 안 함)의 바로 전 날짜: "12.31까지"
const formatUntil = (endsAtIso: string) => {
  const { month, day } = seoulParts(new Date(Date.parse(endsAtIso) - 1).toISOString());
  return `${month}.${day}까지`;
};

const formatPlateNumber = (plateNumber: string) => plateNumber.replace(/(\d{4})$/, " $1").trim();

// 오늘(서울 시간) 주차한 티켓 · 그 전 티켓
const splitByToday = (tickets: LuckyTicket[], now: number) => {
  const today = seoulParts(new Date(now).toISOString()).date;
  return {
    today: tickets.filter((ticket) => seoulParts(ticket.parkedAt).date === today),
    earlier: tickets.filter((ticket) => seoulParts(ticket.parkedAt).date !== today),
  };
};

type TicketMark = { label: string; tone: "scratch" | "win" | "muted" } | null;

// 목록 칸 오른쪽 표시
const ticketMark = (ticket: LuckyTicket): TicketMark => {
  const { scratch } = ticket;
  if (!scratch) return ticket.parkedBeforeEvent ? { label: "시작 전 주차", tone: "muted" } : null;
  if (scratch.results.some((result) => result.outcome === "WIN")) return { label: "당첨", tone: "win" };
  switch (scratch.status) {
    case "READY":
      return { label: "긁기", tone: "scratch" };
    case "LIMIT":
      return { label: "오늘 장수 끝", tone: "muted" };
    case "CLOSED":
      return { label: scratch.closedReason === "SOLD_OUT" ? "상품 소진" : "이벤트 끝", tone: "muted" };
    case "DONE":
      return { label: "긁음", tone: "muted" };
  }
};

// 내 당첨 내역의 지급 상태
const deliveryLabel = (win: Pick<LuckyWin, "deliveryStatus" | "session">) => {
  switch (win.deliveryStatus) {
    case "SENT":
      return "보냄";
    case "UNREACHABLE":
      return "연락 안 됨";
    case "CANCELLED":
      return "취소됨";
    case "PENDING":
      return win.session.status === "COMPLETED" ? "연락 대기" : "출차 완료 뒤 연락";
  }
};

export {
  deliveryLabel,
  formatDateTime,
  formatPlateNumber,
  formatProbability,
  formatUntil,
  formatWon,
  LUCKY_TAXABLE_VALUE_WON,
  splitByToday,
  ticketMark,
};
export type { TicketMark };
