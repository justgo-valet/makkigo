import { NextResponse } from "next/server";

import { recordLocationUseRequestSchema } from "@/libs/location/contracts/locationUse";
import { getCurrentUserId } from "@/server/auth/getCurrentUserId";
import { recordLocationUse } from "@/server/location/recordLocationUse";

import type { NextRequest } from "next/server";

const ERROR_MESSAGES = {
  UNAUTHORIZED: "로그인이 필요합니다.",
  INVALID_REQUEST: "요청을 확인해주세요.",
  LOCATION_CONSENT_REQUIRED: "위치기반서비스 이용약관에 동의해야 내 위치를 쓸 수 있습니다.",
  INTERNAL_SERVER_ERROR: "위치 이용 기록을 남기지 못했습니다.",
} as const;

/** 지도 화면이 내 위치를 받아 쓴 뒤 부른다. 좌표는 받지 않는다. */
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json({ message: ERROR_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const body = recordLocationUseRequestSchema.safeParse(await request.json().catch(() => null));

    if (!body.success) {
      return NextResponse.json({ message: ERROR_MESSAGES.INVALID_REQUEST }, { status: 400 });
    }

    const result = await recordLocationUse(userId, body.data);

    if (!result.ok) {
      return NextResponse.json(
        { code: result.reason, message: ERROR_MESSAGES[result.reason] },
        { status: 403 },
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to record location use", error);

    return NextResponse.json({ message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR }, { status: 500 });
  }
}
