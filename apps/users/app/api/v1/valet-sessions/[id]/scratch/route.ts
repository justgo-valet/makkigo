import { NextResponse } from "next/server";

import { valetSessionScratchRequestSchema } from "@/libs/luckyScratch/contracts/luckyScratch";
import { valetSessionIdSchema } from "@/libs/valet/contracts/arrival";
import { getCurrentUserId } from "@/server/auth/getCurrentUserId";
import { scratchTicket } from "@/server/luckyScratch/scratchTicket";

import type { ScratchErrorCode } from "@/libs/luckyScratch/contracts/luckyScratch";
import type { NextRequest } from "next/server";

const ERROR_MESSAGES = {
  UNAUTHORIZED: "로그인이 필요합니다.",
  INVALID_REQUEST: "긁을 칸을 확인해주세요.",
  SESSION_NOT_FOUND: "발렛 티켓을 찾을 수 없어요.",
  NOT_ELIGIBLE: "이 티켓에는 긁는 칸이 없어요.",
  EVENT_ENDED: "이벤트가 끝났어요.",
  ATTEMPT_MISMATCH: "지금 긁을 수 있는 칸이 아니에요. 화면을 새로 고쳐 주세요.",
  RETRY_LIMIT: "한 번 더는 여기까지예요.",
  SOLD_OUT: "상품이 모두 나갔어요.",
  DAILY_LIMIT: "오늘 긁을 수 있는 티켓을 모두 긁었어요.",
  INTERNAL_SERVER_ERROR: "긁지 못했어요. 다시 시도해 주세요.",
} as const;

const ERROR_STATUSES: Record<ScratchErrorCode, number> = {
  SESSION_NOT_FOUND: 404,
  NOT_ELIGIBLE: 409,
  EVENT_ENDED: 409,
  ATTEMPT_MISMATCH: 409,
  RETRY_LIMIT: 409,
  SOLD_OUT: 409,
  DAILY_LIMIT: 409,
};

// 처음 긁을 때 결과를 정해 기록한다. 같은 attempt 를 다시 보내면 기록된 결과를 그대로 돌려준다(200).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json({ message: ERROR_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const valetSessionId = valetSessionIdSchema.safeParse((await params).id);

    if (!valetSessionId.success) {
      return NextResponse.json(
        { code: "SESSION_NOT_FOUND", message: ERROR_MESSAGES.SESSION_NOT_FOUND },
        { status: 404 },
      );
    }

    const body = valetSessionScratchRequestSchema.safeParse(await request.json().catch(() => null));

    if (!body.success) {
      return NextResponse.json({ message: ERROR_MESSAGES.INVALID_REQUEST }, { status: 400 });
    }

    const result = await scratchTicket(userId, valetSessionId.data, body.data.attempt);

    if (!result.ok) {
      return NextResponse.json(
        { code: result.reason, message: ERROR_MESSAGES[result.reason] },
        { status: ERROR_STATUSES[result.reason] },
      );
    }

    return NextResponse.json(result.scratch);
  } catch (error) {
    console.error("Failed to scratch lucky ticket", error);

    return NextResponse.json({ message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR }, { status: 500 });
  }
}
