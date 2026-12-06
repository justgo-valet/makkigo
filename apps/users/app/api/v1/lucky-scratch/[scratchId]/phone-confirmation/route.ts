import { NextResponse } from "next/server";

import { luckyScratchIdSchema } from "@/libs/luckyScratch/contracts/luckyScratch";
import { getCurrentUserId } from "@/server/auth/getCurrentUserId";
import { confirmLuckyWinPhone } from "@/server/luckyScratch/luckyWins";

import type { NextRequest } from "next/server";

const ERROR_MESSAGES = {
  UNAUTHORIZED: "로그인이 필요합니다.",
  WIN_NOT_FOUND: "당첨 기록을 찾을 수 없어요.",
  INTERNAL_SERVER_ERROR: "번호 확인을 저장하지 못했어요. 다시 시도해 주세요.",
} as const;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ scratchId: string }> },
) {
  try {
    const userId = await getCurrentUserId(request);

    if (!userId) {
      return NextResponse.json({ message: ERROR_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const scratchId = luckyScratchIdSchema.safeParse((await params).scratchId);

    if (!scratchId.success || !(await confirmLuckyWinPhone(userId, scratchId.data))) {
      return NextResponse.json(
        { code: "WIN_NOT_FOUND", message: ERROR_MESSAGES.WIN_NOT_FOUND },
        { status: 404 },
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to confirm lucky scratch phone number", error);

    return NextResponse.json({ message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR }, { status: 500 });
  }
}
