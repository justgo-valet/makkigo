import { NextResponse } from "next/server";

import { guestAlimtalkRequestSchema } from "@/libs/guest/contracts/guest";
import { sendGuestParkedAlimtalk } from "@/server/guest/guestAlimtalk";
import { getGuestSession } from "@/server/guest/guestValet";

import { NO_STORE, guestError, startGuestRequest } from "../../../guestRoute";

import type { SendGuestAlimtalkFailure } from "@/server/guest/guestAlimtalk";
import type { NextRequest } from "next/server";

const ALIMTALK_ERRORS: Record<SendGuestAlimtalkFailure, { message: string; status: number }> = {
  SESSION_NOT_FOUND: {
    message: "맡긴 차량을 찾지 못했어요. 차량 번호를 확인해 주세요.",
    status: 404,
  },
  NOT_PARKED: { message: "아직 주차 완료되지 않은 차량이에요.", status: 409 },
  MEMBER_SESSION: {
    message: "앱 회원 차량은 앱 알림으로 안내해 드려요.",
    status: 409,
  },
  LIMIT_REACHED: {
    message: "안내를 더 보낼 수 없어요. 기사님께 문의해 주세요.",
    status: 409,
  },
  NOT_CONFIGURED: { message: "지금은 안내를 보낼 수 없어요.", status: 503 },
  REJECTED: {
    message: "안내를 보내지 못했어요. 휴대폰 번호를 확인해 주세요.",
    status: 422,
  },
  UNAVAILABLE: { message: "안내를 보내지 못했어요. 잠시 후 다시 시도해 주세요.", status: 502 },
};

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const started = await startGuestRequest(request, params, "alimtalk");
    if ("response" in started) return started.response;

    const body = guestAlimtalkRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return guestError("INVALID_REQUEST", "휴대폰 번호와 동의 내용을 확인해 주세요.", 400);
    }

    const result = await sendGuestParkedAlimtalk(started.merchantId, body.data);
    if (!result.ok) {
      const error = ALIMTALK_ERRORS[result.reason];
      return guestError(result.reason, error.message, error.status);
    }

    return NextResponse.json(await getGuestSession(started.merchantId, body.data.plateNumber), {
      headers: NO_STORE,
    });
  } catch (error) {
    console.error("Failed to send guest alimtalk", error);
    return guestError("INTERNAL_SERVER_ERROR", "안내를 보내지 못했어요.", 500);
  }
}
