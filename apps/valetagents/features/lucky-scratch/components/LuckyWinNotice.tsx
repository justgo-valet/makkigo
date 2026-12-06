"use client";

import { Button } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import PhoneSheet from "@/features/settings/components/PhoneSheet";
import { useStaffPhone } from "@/features/settings/hooks/useStaffPhone";

import { formatWon, LUCKY_TAXABLE_VALUE_WON } from "../formatters";

import { LuckyPhoneNotice, LuckyPrizeImage } from "./LuckyInfo";

import type { useLuckyTickets } from "../hooks/useLuckyTickets";

type LuckyPage = ReturnType<typeof useLuckyTickets>;

const TAX_MESSAGE = "5만 원이 넘는 상품은 제세공과금(22%)이 있어요.";

// 티켓을 긁어 당첨됐을 때의 당첨 안내 · 연락받을 번호 등록 / 변경
export default function LuckyWinNotice({ page }: Readonly<{ page: LuckyPage }>) {
  const { winNotice, wins } = page;
  const phoneForm = useStaffPhone(wins.data?.phone ?? null, page.refresh);
  // 시트 위에 시트를 겹치지 않게, 당첨 안내를 닫고 번호 시트를 연다
  const editPhone = () => {
    page.closeWinNotice();
    phoneForm.open();
  };

  return (
    <>
      <BottomSheet open={winNotice !== null} onClose={page.closeWinNotice}>
        <BottomSheetContent className="max-h-[85dvh]">
          <BottomSheetHeader
            title={winNotice ? `축하해요! ${winNotice.name} 당첨` : "당첨"}
            description="이 차가 출차 완료되면 운영팀이 등록된 휴대폰 번호로 연락드려요."
          />
          <div className="min-h-0 overflow-y-auto px-5 pt-3">
            {winNotice && (
              <div className="flex flex-col items-center gap-4">
                <LuckyPrizeImage prize={winNotice} size={120} />
                <p className="text-sm text-(--tertiary-color) tabular-nums">{formatWon(winNotice.valueWon)} 상당</p>
                <div className="w-full">
                  {wins.data ? (
                    <LuckyPhoneNotice phone={wins.data.phone} onEdit={editPhone} />
                  ) : (
                    <p className="text-sm text-(--tertiary-color)">…</p>
                  )}
                </div>
                <p className="text-sm break-keep text-(--tertiary-color)">
                  출차 완료 전에는 상품을 보내 드리지 않아요. 당첨은 행운 스크래치의 내 당첨에서 다시 볼 수 있어요.
                </p>
                {winNotice.valueWon > LUCKY_TAXABLE_VALUE_WON && (
                  <p className="text-sm break-keep text-(--tertiary-color)">{TAX_MESSAGE}</p>
                )}
              </div>
            )}
          </div>
          <BottomSheetFooter className="pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
            <Button type="button" size="xl" className="w-full" onClick={page.closeWinNotice}>
              확인
            </Button>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
      <PhoneSheet form={phoneForm} />
    </>
  );
}
