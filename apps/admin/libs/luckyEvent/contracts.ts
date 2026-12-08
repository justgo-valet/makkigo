import { z } from "zod";

// 행운 스크래치 이벤트 · 상품 (슈퍼 어드민) → docs/planning/lucky-scratch.md
const PPM_TOTAL = 1_000_000;
const MAX_LUCKY_EVENT_TITLE_LENGTH = 60;
const MAX_LUCKY_RULES_LENGTH = 4000;
const MAX_LUCKY_PRIZE_NAME_LENGTH = 40;
// 한 번 더는 티켓당 최대 3번(어드민에서 고르지 않음). 마지막 시도에서 한 번 더가 뽑히면 꽝
const LUCKY_MAX_RETRIES = 3;
const MAX_LUCKY_SELECTED_MERCHANTS = 200;
const MAX_LUCKY_PRIZES = 10;
const MAX_LUCKY_PRIZE_VALUE_WON = 100_000_000;
const MAX_LUCKY_PRIZE_QUANTITY = 1_000_000;
// 5만 원이 넘으면 제세공과금(22%) 안내가 필요한 상품
const LUCKY_TAXABLE_VALUE_WON = 50_000;
const luckyMerchantScopes = ["ALL", "SELECTED"] as const;
const luckyAudiences = ["CUSTOMER", "AGENT"] as const;
const MAX_LUCKY_DAILY_LIMIT = 100;
// 기사 이벤트는 가짜 주차로 긁는 칸을 늘리지 못하게 하루 장수를 기본으로 막는다
const DEFAULT_AGENT_DAILY_LIMIT = 10;
const LUCKY_AUDIENCE_LABELS = { CUSTOMER: "고객", AGENT: "발렛 기사" } as const;

// 화면 문구 기본값. {기간} · {대상 업체} 는 고객 앱이 이벤트 값으로 바꿔 보여 준다.
const DEFAULT_LUCKY_RULES = [
  "기간: {기간}",
  "마끼고 회원이 기간 중 {대상 스토어}에서 발렛 티켓을 받을 때(주차 완료)마다 티켓 뒷면에 긁는 칸을 드려요. 같은 스토어는 하루 1장만 긁을 수 있어요.",
  '"한 번 더" 가 나오면 같은 티켓에서 바로 한 번 더 긁어요.',
  "상품별 수량과 당첨 확률은 경품 안내에 있어요. 상품이 모두 나가면 이벤트가 일찍 끝날 수 있어요.",
  "당첨되면 운영팀이 마이페이지에 등록된 휴대폰 번호로 7일 안에 연락드리고, 상품은 그 발렛 이용이 출차 완료된 뒤 14일 안에 보내 드려요. 휴대폰 번호는 따로 인증하지 않으니 미리 확인해 주세요. 틀린 번호로 보낸 상품은 다시 보내 드리기 어려워요.",
  "5만 원이 넘는 상품은 제세공과금(22%)이 있어요.",
  "긁지 않은 칸은 이벤트가 끝나면 사라져요.",
  "Apple은 이 이벤트의 후원사가 아니며 이벤트와 관련이 없어요.",
  "문의: 마이페이지 › 고객센터",
].join("\n");

const DEFAULT_AGENT_LUCKY_RULES = [
  "기간: {기간}",
  "마끼고 파트너 발렛 기사가 기간 중 {대상 스토어}에서 주차를 완료할 때마다 그 티켓 뒷면에 긁는 칸을 드려요. 하루 {하루 장수}장까지 긁을 수 있어요.",
  '"한 번 더" 가 나오면 같은 티켓에서 바로 한 번 더 긁어요.',
  "상품별 수량과 당첨 확률은 경품 안내에 있어요. 상품이 모두 나가면 이벤트가 일찍 끝날 수 있어요.",
  "당첨된 상품은 그 발렛이 출차 완료된 뒤, 운영팀이 등록된 휴대폰 번호로 7일 안에 연락드려요. 고객 동의 없이 만든 주차 · 출차 기록은 당첨에서 빠질 수 있어요.",
  "5만 원이 넘는 상품은 제세공과금(22%)이 있어요.",
  "긁지 않은 칸은 이벤트가 끝나면 사라져요.",
  "Apple은 이 이벤트의 후원사가 아니며 이벤트와 관련이 없어요.",
].join("\n");

const ppmSchema = z.number().int().min(0).max(PPM_TOTAL);
const isoDateSchema = z.string().datetime({ offset: true }).transform((value) => new Date(value));

const luckyEventBodySchema = z
  .object({
    audience: z.enum(luckyAudiences),
    title: z.string().trim().min(1).max(MAX_LUCKY_EVENT_TITLE_LENGTH),
    startsAt: isoDateSchema,
    endsAt: isoDateSchema,
    merchantScope: z.enum(luckyMerchantScopes),
    merchantIds: z.array(z.number().int().positive()).max(MAX_LUCKY_SELECTED_MERCHANTS),
    retryProbabilityPpm: ppmSchema,
    dailyLimitPerPerson: z.number().int().min(1).max(MAX_LUCKY_DAILY_LIMIT).nullable(),
    rulesText: z.string().trim().min(1).max(MAX_LUCKY_RULES_LENGTH),
  })
  .strict()
  .refine((body) => body.startsAt < body.endsAt, { path: ["endsAt"], message: "끝 시각은 시작보다 뒤여야 해요." })
  .refine((body) => body.merchantScope === "ALL" || body.merchantIds.length > 0, {
    path: ["merchantIds"],
    message: "대상 스토어를 하나 이상 골라 주세요.",
  });

const luckyPrizeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_LUCKY_PRIZE_NAME_LENGTH),
    valueWon: z.number().int().min(0).max(MAX_LUCKY_PRIZE_VALUE_WON),
    totalQuantity: z.number().int().min(1).max(MAX_LUCKY_PRIZE_QUANTITY),
    dailyQuantity: z.number().int().min(1).max(MAX_LUCKY_PRIZE_QUANTITY).nullable(),
    probabilityPpm: ppmSchema,
    displayOrder: z.number().int().min(0).max(99),
    // 새로 올린 사진의 staging 키. 사진을 바꾸지 않으면 null
    imageStagingKey: z.string().nullable(),
  })
  .strict()
  .refine((body) => body.dailyQuantity === null || body.dailyQuantity <= body.totalQuantity, {
    path: ["dailyQuantity"],
    message: "하루 수량은 총 수량보다 클 수 없어요.",
  });

// 이벤트는 상품과 함께 만든다(상품 없이 시작되면 모두 꽝). 상품마다 새로 올린 사진이 있어야 한다
const luckyEventCreateBodySchema = z
  .object({
    event: luckyEventBodySchema,
    prizes: z
      .array(luckyPrizeBodySchema)
      .min(1, "상품을 하나 이상 더해 주세요.")
      .max(MAX_LUCKY_PRIZES, `상품은 이벤트마다 ${MAX_LUCKY_PRIZES}개까지예요.`),
  })
  .strict();

const luckyDeliveryStatuses = ["PENDING", "SENT", "UNREACHABLE", "CANCELLED"] as const;
const MAX_LUCKY_DELIVERY_MEMO_LENGTH = 500;
const LUCKY_DELIVERY_LABELS = { PENDING: "연락 대기", SENT: "보냄", UNREACHABLE: "연락 안 됨", CANCELLED: "취소" } as const;
const luckyDeliveryBodySchema = z
  .object({
    status: z.enum(luckyDeliveryStatuses),
    memo: z.string().trim().max(MAX_LUCKY_DELIVERY_MEMO_LENGTH).nullable(),
  })
  .strict();

type LuckyEventPhase = "UPCOMING" | "LIVE" | "ENDED";

const luckyEventPhase = (event: { startsAt: Date; endsAt: Date }, now: Date): LuckyEventPhase => {
  if (now < event.startsAt) return "UPCOMING";
  if (now < event.endsAt) return "LIVE";
  return "ENDED";
};

// % 입력(소수 넷째 자리까지) ↔ ppm 저장
const percentToPpm = (percent: number) => Math.round(percent * 10_000);
const ppmToPercent = (ppm: number) => ppm / 10_000;

// 티켓 한 장에서 상품이 나올 확률(ppm). 한 번 더가 나오면 같은 확률로 다시 뽑으므로
// 상품 확률 × (1 + r + r² + … + r^최대 횟수). 시도마다 독립.
const ticketWinPpm = (prizePpm: number, retryPpm: number, maxRetries = LUCKY_MAX_RETRIES) => {
  const retry = retryPpm / PPM_TOTAL;
  let attempts = 0;
  for (let k = 0; k <= maxRetries; k += 1) attempts += retry ** k;
  return Math.round(prizePpm * attempts);
};

export {
  LUCKY_DELIVERY_LABELS,
  luckyDeliveryBodySchema,
  luckyDeliveryStatuses,
  MAX_LUCKY_DELIVERY_MEMO_LENGTH,
  DEFAULT_AGENT_DAILY_LIMIT,
  DEFAULT_AGENT_LUCKY_RULES,
  DEFAULT_LUCKY_RULES,
  LUCKY_AUDIENCE_LABELS,
  luckyAudiences,
  MAX_LUCKY_DAILY_LIMIT,
  LUCKY_MAX_RETRIES,
  LUCKY_TAXABLE_VALUE_WON,
  luckyEventBodySchema,
  luckyEventCreateBodySchema,
  luckyEventPhase,
  luckyMerchantScopes,
  luckyPrizeBodySchema,
  MAX_LUCKY_EVENT_TITLE_LENGTH,
  MAX_LUCKY_PRIZE_NAME_LENGTH,
  MAX_LUCKY_PRIZES,
  MAX_LUCKY_RULES_LENGTH,
  percentToPpm,
  PPM_TOTAL,
  ppmToPercent,
  ticketWinPpm,
};
export type LuckyEventBody = z.input<typeof luckyEventBodySchema>;
export type LuckyEventInput = z.output<typeof luckyEventBodySchema>;
export type LuckyEventCreateBody = z.input<typeof luckyEventCreateBodySchema>;
export type LuckyPrizeBody = z.input<typeof luckyPrizeBodySchema>;
export type LuckyPrizeInput = z.output<typeof luckyPrizeBodySchema>;
export type LuckyDeliveryBody = z.input<typeof luckyDeliveryBodySchema>;
export type { LuckyEventPhase };
