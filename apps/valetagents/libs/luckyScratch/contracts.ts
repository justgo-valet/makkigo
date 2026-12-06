import { z } from "zod";

import type { TicketDesign } from "@makkigo/ticket-design";

// 발렛 기사 행운 스크래치(파트너 앱 "발렛 티켓") → docs/planning/lucky-scratch.md#발렛-기사-이벤트

const MAX_LUCKY_ATTEMPT = 20;

const scratchRequestSchema = z.object({ attempt: z.number().int().min(1).max(MAX_LUCKY_ATTEMPT) }).strict();

type LuckyOutcome = "WIN" | "RETRY" | "LOSE";
type LuckyDeliveryStatus = "PENDING" | "SENT" | "UNREACHABLE" | "CANCELLED";
type LuckySessionStatus = "ARRIVING" | "PARKED" | "PICKUP_REQUESTED" | "PICKUP_PREPARING" | "COMPLETED" | "CANCELLED";

interface LuckyPrizeSummary {
  id: number;
  name: string;
  imageUrl: string;
  valueWon: number;
}

interface LuckyPrizeInfo extends LuckyPrizeSummary {
  totalQuantity: number;
  remainingQuantity: number;
  probabilityPpm: number;
}

interface LuckyAttemptResult {
  attempt: number;
  outcome: LuckyOutcome;
  prizeId: number | null;
  symbols: string[];
}

interface ScratchResponse extends LuckyAttemptResult {
  scratchId: number;
  prize: LuckyPrizeSummary | null;
  canRetry: boolean;
}

interface CurrentLuckyEvent {
  id: number;
  title: string;
  startsAt: string;
  endsAt: string;
  // {기간} · {대상 업체} · {하루 장수} 를 바꾼 유의사항(한 줄이 한 항목)
  rules: string[];
  merchantNames: string[] | null;
  prizes: LuckyPrizeInfo[];
  retryProbabilityPpm: number;
  maxRetries: number;
  dailyLimit: number | null;
  todayUsed: number;
}

interface CurrentLuckyEventResponse {
  event: CurrentLuckyEvent | null;
}

// 긁는 칸 상태: READY 긁을 칸 있음 · DONE 다 긁음 · CLOSED 이벤트 끝 · 상품 소진 · LIMIT 오늘 장수를 다 씀
type LuckyTicketScratchStatus = "READY" | "DONE" | "CLOSED" | "LIMIT";

interface LuckyTicketScratch {
  eventId: number;
  status: LuckyTicketScratchStatus;
  results: LuckyAttemptResult[];
  canScratch: boolean;
  nextAttempt: number | null;
  closedReason: "ENDED" | "SOLD_OUT" | null;
}

interface LuckyTicket {
  sessionId: number;
  status: LuckySessionStatus;
  plateNumber: string;
  merchantName: string | null;
  ticketNumber: number | null;
  parkedAt: string;
  design: TicketDesign;
  // 기사 이벤트 대상이 아니면 null
  scratch: LuckyTicketScratch | null;
  // 대상 업체의 진행 중 기사 이벤트가 이 티켓 주차 뒤에 시작돼 칸이 없을 때 true(안내 문구용)
  parkedBeforeEvent: boolean;
}

interface LuckyTicketEvent {
  id: number;
  title: string;
  endsAt: string;
  prizes: LuckyPrizeSummary[];
}

interface LuckyTicketsResponse {
  items: LuckyTicket[];
  events: LuckyTicketEvent[];
}

interface LuckyWin {
  scratchId: number;
  eventTitle: string;
  prize: LuckyPrizeSummary | null;
  createdAt: string;
  deliveryStatus: LuckyDeliveryStatus;
  session: {
    id: number;
    status: LuckySessionStatus;
    plateNumber: string;
    merchantName: string | null;
    ticketNumber: number | null;
  };
}

interface LuckyWinsResponse {
  items: LuckyWin[];
  // 당첨 연락을 받을 번호(staff.phone). 비어 있을 수 있음
  phone: string | null;
}

export { MAX_LUCKY_ATTEMPT, scratchRequestSchema };
export type {
  CurrentLuckyEvent,
  CurrentLuckyEventResponse,
  LuckyAttemptResult,
  LuckyDeliveryStatus,
  LuckyOutcome,
  LuckyPrizeInfo,
  LuckyPrizeSummary,
  LuckySessionStatus,
  LuckyTicket,
  LuckyTicketEvent,
  LuckyTicketScratch,
  LuckyTicketScratchStatus,
  LuckyTicketsResponse,
  LuckyWin,
  LuckyWinsResponse,
  ScratchResponse,
};
