import { z } from "zod";

// 행운 스크래치(고객) 요청 · 응답 형식 → docs/planning/lucky-scratch.md

const LUCKY_OUTCOMES = ["WIN", "RETRY", "LOSE"] as const;
const TICKET_SCRATCH_STATUSES = ["NONE", "READY", "DONE"] as const;
const LUCKY_CLOSED_REASONS = ["ENDED", "SOLD_OUT"] as const;
const LUCKY_DELIVERY_STATUSES = ["PENDING", "SENT", "UNREACHABLE", "CANCELLED"] as const;
// 5만 원이 넘는 상품은 제세공과금(22%) 안내
const LUCKY_TAXABLE_VALUE_WON = 50_000;
const LUCKY_PPM_TOTAL = 1_000_000;

const luckyPrizeSummarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  valueWon: z.number().int(),
});

const ticketScratchAttemptSchema = z.object({
  scratchId: z.number().int(),
  attempt: z.number().int(),
  outcome: z.enum(LUCKY_OUTCOMES),
  prizeId: z.number().int().nullable(),
  symbols: z.array(z.string()),
  prize: luckyPrizeSummarySchema.nullable(),
  phoneConfirmed: z.boolean(),
});

// 티켓 조회에 붙는 긁는 칸 상태. NONE 이면 나머지는 비어 있다.
const ticketScratchSchema = z.object({
  status: z.enum(TICKET_SCRATCH_STATUSES),
  eventId: z.number().int().nullable(),
  endsAt: z.iso.datetime().nullable(),
  prizes: z.array(luckyPrizeSummarySchema),
  attempts: z.array(ticketScratchAttemptSchema),
  canScratch: z.boolean(),
  nextAttempt: z.number().int().nullable(),
  closedReason: z.enum(LUCKY_CLOSED_REASONS).nullable(),
});

const valetSessionScratchRequestSchema = z.object({
  attempt: z.number().int().min(1).max(100),
});

const valetSessionScratchResponseSchema = z.object({
  scratchId: z.number().int(),
  attempt: z.number().int(),
  outcome: z.enum(LUCKY_OUTCOMES),
  prizeId: z.number().int().nullable(),
  symbols: z.array(z.string()),
  prize: luckyPrizeSummarySchema.nullable(),
  canRetry: z.boolean(),
});

const SCRATCH_ERROR_CODES = [
  "SESSION_NOT_FOUND",
  "NOT_ELIGIBLE",
  "EVENT_ENDED",
  "ATTEMPT_MISMATCH",
  "RETRY_LIMIT",
  "SOLD_OUT",
  "DAILY_LIMIT",
] as const;

const scratchErrorResponseSchema = z.object({
  code: z.enum(SCRATCH_ERROR_CODES),
  message: z.string(),
});

const currentLuckyPrizeSchema = luckyPrizeSummarySchema.extend({
  totalQuantity: z.number().int(),
  remainingQuantity: z.number().int(),
  probabilityPpm: z.number().int(),
});

const currentLuckyEventSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  merchantScope: z.enum(["ALL", "SELECTED"]),
  merchantNames: z.array(z.string()),
  prizes: z.array(currentLuckyPrizeSchema),
  retryProbabilityPpm: z.number().int(),
  maxRetries: z.number().int(),
  // {기간} · {대상 업체} 를 이벤트 값으로 바꾼 유의사항(한 줄이 한 항목)
  rulesText: z.string(),
});

const currentLuckyEventResponseSchema = z.object({
  event: currentLuckyEventSchema.nullable(),
  // 지금 긁을 수 있는 내 티켓(홈 "긁기" 표시 · 앱 안 안내)
  readySessionIds: z.array(z.number().int()),
});

const luckyWinSchema = z.object({
  scratchId: z.number().int(),
  valetSessionId: z.number().int(),
  prize: luckyPrizeSummarySchema,
  createdAt: z.iso.datetime(),
  phoneConfirmed: z.boolean(),
  deliveryStatus: z.enum(LUCKY_DELIVERY_STATUSES),
});

const luckyWinsResponseSchema = z.object({ wins: z.array(luckyWinSchema) });

const luckyScratchIdSchema = z.coerce.number().int().positive();

type LuckyOutcome = (typeof LUCKY_OUTCOMES)[number];
type LuckyPrizeSummary = z.infer<typeof luckyPrizeSummarySchema>;
type TicketScratch = z.infer<typeof ticketScratchSchema>;
type TicketScratchAttempt = z.infer<typeof ticketScratchAttemptSchema>;
type ValetSessionScratchResponse = z.infer<typeof valetSessionScratchResponseSchema>;
type ScratchErrorCode = (typeof SCRATCH_ERROR_CODES)[number];
type CurrentLuckyEvent = z.infer<typeof currentLuckyEventSchema>;
type CurrentLuckyEventResponse = z.infer<typeof currentLuckyEventResponseSchema>;
type LuckyWin = z.infer<typeof luckyWinSchema>;
type LuckyWinsResponse = z.infer<typeof luckyWinsResponseSchema>;
type LuckyDeliveryStatus = (typeof LUCKY_DELIVERY_STATUSES)[number];

export {
  currentLuckyEventResponseSchema,
  LUCKY_PPM_TOTAL,
  LUCKY_TAXABLE_VALUE_WON,
  luckyScratchIdSchema,
  luckyWinsResponseSchema,
  SCRATCH_ERROR_CODES,
  scratchErrorResponseSchema,
  ticketScratchSchema,
  valetSessionScratchRequestSchema,
  valetSessionScratchResponseSchema,
};
export type {
  CurrentLuckyEvent,
  CurrentLuckyEventResponse,
  LuckyDeliveryStatus,
  LuckyOutcome,
  LuckyPrizeSummary,
  LuckyWin,
  LuckyWinsResponse,
  ScratchErrorCode,
  TicketScratch,
  TicketScratchAttempt,
  ValetSessionScratchResponse,
};
