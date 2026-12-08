import { NextResponse } from "next/server";

import { getCurrentUserId } from "@/server/auth/getCurrentUserId";
import { listMapMerchants } from "@/server/merchant/listMapMerchants";

import type { MapMerchantsResponse } from "@/libs/merchant/contracts/merchantMap";
import type { NextRequest } from "next/server";

const ERROR_MESSAGES = {
  UNAUTHORIZED: "로그인이 필요합니다.",
  INTERNAL_SERVER_ERROR: "지도에 보여줄 스토어를 불러오지 못했습니다.",
} as const;

/**
 * 지도 화면용 업체 목록. 지도 범위 · 고객 위치를 받지 않고 고를 수 있는 업체를 전부 돌려준다.
 * 화면이 범위 · 거리를 직접 계산하므로 고객 좌표가 서버 요청 · 로그에 남지 않는다.
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json({ message: ERROR_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    return NextResponse.json<MapMerchantsResponse>(await listMapMerchants());
  } catch (error) {
    console.error("Failed to list map merchants", error);

    return NextResponse.json({ message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR }, { status: 500 });
  }
}
