"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import LuckyPrizeImage from "@/features/luckyScratch/components/LuckyPrizeImage";
import EditNumberSheet from "@/features/mypage/components/EditNumberSheet";

import type { LuckyWinConfirm } from "@/features/luckyScratch/hooks/useLuckyWinConfirm";

const PHONE_EDIT_DESCRIPTION =
  "당첨 연락과 발렛 알림을 이 번호로 받아요. 마이페이지의 번호도 함께 바뀌어요.";

function ScrollBody({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-6">{children}</div>;
}

function WinSheet({ confirm }: Readonly<{ confirm: LuckyWinConfirm }>) {
  const { win } = confirm;
  if (!win) return null;
  return (
    <BottomSheet open={win.isOpen} onClose={win.close}>
      <BottomSheetContent className="max-h-[90dvh]">
        <BottomSheetHeader
          title={`축하해요! ${win.prize.name} 당첨`}
          description="운영팀이 7일 안에 아래 번호로 연락드려요."
        />
        <ScrollBody>
          <div className="flex flex-col items-center gap-4">
            <span className="relative flex size-36 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(33,112,214,0.18)_0%,rgba(33,112,214,0)_68%)] motion-safe:animate-pulse"
              />
              <LuckyPrizeImage prize={win.prize} size={104} />
            </span>
            <div className="flex w-full flex-col items-center gap-1 rounded-xl bg-(--surface-color) px-4 py-3">
              <span className="text-xs text-(--tertiary-color)">연락받을 휴대폰 번호</span>
              <span className="text-2xl font-bold tabular-nums text-(--base-color)">
                {win.phoneNumber ?? (win.isPhoneLoading ? "불러오는 중…" : "등록된 번호가 없어요")}
              </span>
            </div>
            <p className="text-sm leading-relaxed break-keep text-(--tertiary-color)">
              휴대폰 번호는 따로 인증하지 않아요. 내 번호가 맞는지 꼭 확인해 주세요. 틀린 번호로
              보낸 상품은 다시 보내 드리기 어려워요.
            </p>
            {win.isTaxable && (
              <p className="w-full rounded-xl bg-(--surface-color) px-4 py-3 text-sm leading-relaxed break-keep text-(--base-color)">
                5만 원이 넘는 상품이라 제세공과금(22%)이 있어요. 운영팀이 연락드릴 때 자세히 안내해
                드려요.
              </p>
            )}
          </div>
        </ScrollBody>
        <BottomSheetFooter className="pt-0">
          {win.errorMessage && <FieldError>{win.errorMessage}</FieldError>}
          <Button
            type="button"
            size="xl"
            className="w-full"
            disabled={win.isConfirming || !win.phoneNumber}
            onClick={win.confirm}
          >
            {win.isConfirming ? "저장하는 중…" : "내 번호가 맞아요"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full text-(--tertiary-color)"
            disabled={win.isConfirming}
            onClick={win.changePhone}
          >
            {win.phoneNumber ? "번호 바꾸기" : "번호 등록하기"}
          </Button>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  );
}

// 당첨 안내(번호 확인) · 번호 바꾸기 시트
export default function LuckyWinSheets({ confirm }: Readonly<{ confirm: LuckyWinConfirm }>) {
  return (
    <>
      <WinSheet confirm={confirm} />
      {confirm.win && (
        <EditNumberSheet edit={confirm.phoneEdit} description={PHONE_EDIT_DESCRIPTION} />
      )}
    </>
  );
}
