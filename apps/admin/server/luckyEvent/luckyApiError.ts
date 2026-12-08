import "server-only";

import { apiError } from "@/server/common/apiResponse";

import { LUCKY_RULE_MESSAGES } from "./luckyEventRules";

type Reason = keyof typeof LUCKY_RULE_MESSAGES | "NOT_FOUND" | "MERCHANT_NOT_FOUND" | "INVALID_UPLOAD" | "SESSION_NOT_COMPLETED";

const luckyApiError = (reason: Reason, notFoundMessage = "이벤트를 찾을 수 없습니다.") => {
  if (reason === "NOT_FOUND") return apiError("LUCKY_NOT_FOUND", notFoundMessage, 404);
  if (reason === "MERCHANT_NOT_FOUND") return apiError(reason, "고른 스토어 중 찾을 수 없는 스토어가 있습니다.", 400);
  if (reason === "INVALID_UPLOAD") return apiError(reason, "상품 사진을 확인하지 못했습니다. 다시 올려 주세요.", 422);
  if (reason === "SESSION_NOT_COMPLETED") {
    return apiError(reason, "출차 완료 전인 발렛이에요. 출차가 끝난 뒤에 보냄으로 바꿀 수 있어요.", 409);
  }
  return apiError(reason, LUCKY_RULE_MESSAGES[reason], 409);
};

export { luckyApiError };
