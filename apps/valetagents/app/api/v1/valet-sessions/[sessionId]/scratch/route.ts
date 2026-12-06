import { scratchRequestSchema } from "@/libs/luckyScratch/contracts";
import { getCurrentStaffId } from "@/server/auth/getCurrentStaffId";
import { apiError, privateJson } from "@/server/common/apiResponse";
import { isSameOrigin } from "@/server/common/isSameOrigin";
import { requireImageBaseUrl } from "@/server/luckyScratch/agentLuckyData";
import { scratchAgentTicket } from "@/server/luckyScratch/scratchAgentTicket";

import type { ScratchAgentTicketError } from "@/server/luckyScratch/scratchAgentTicket";
import type { NextRequest } from "next/server";

const ERROR_RESPONSES = {
  SESSION_NOT_FOUND: { status: 404, message: "내가 주차한 차의 티켓만 긁을 수 있어요." },
  NOT_ELIGIBLE: { status: 409, message: "이 티켓에는 긁는 칸이 없어요." },
  EVENT_ENDED: { status: 409, message: "이벤트가 끝났어요." },
  ATTEMPT_MISMATCH: { status: 409, message: "지금 긁을 수 있는 칸이 없어요. 화면을 새로 고쳐 주세요." },
  DAILY_LIMIT: { status: 409, message: "오늘 긁을 수 있는 티켓을 모두 긁었어요. 내일 다시 긁어 주세요." },
  SOLD_OUT: { status: 409, message: "상품이 모두 나갔어요." },
} as const satisfies Record<ScratchAgentTicketError, { status: number; message: string }>;

const parseId = (value: string) => {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    if (!isSameOrigin(request)) return apiError("INVALID_ORIGIN", "요청을 확인할 수 없습니다.", 403);
    const staffId = await getCurrentStaffId(request);
    if (!staffId) return apiError("AUTH_REQUIRED", "로그인이 필요합니다.", 401);

    const valetSessionId = parseId((await params).sessionId);
    const body = scratchRequestSchema.safeParse(await request.json().catch(() => null));
    if (!valetSessionId || !body.success) return apiError("INVALID_REQUEST", "요청을 확인할 수 없어요.", 400);

    const scratched = await scratchAgentTicket({
      staffId,
      valetSessionId,
      attempt: body.data.attempt,
      imageBaseUrl: requireImageBaseUrl(),
    });
    if (!scratched.ok) {
      const error = ERROR_RESPONSES[scratched.reason];
      return apiError(scratched.reason, error.message, error.status);
    }
    return privateJson(scratched.result);
  } catch (error) {
    console.error("Failed to scratch lucky ticket", error);
    return apiError("INTERNAL_ERROR", "긁기를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
