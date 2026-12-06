"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import Image from "next/image";

import PhoneSheet from "@/features/settings/components/PhoneSheet";
import { useStaffPhone } from "@/features/settings/hooks/useStaffPhone";
import { formatStaffPhone } from "@/libs/staff/contracts/phone";

import {
  deliveryLabel,
  formatDateTime,
  formatPlateNumber,
  formatProbability,
  formatWon,
  LUCKY_TAXABLE_VALUE_WON,
} from "../formatters";

import type { useLuckyTickets } from "../hooks/useLuckyTickets";
import type { ReactNode } from "react";
import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts";

type LuckyPage = ReturnType<typeof useLuckyTickets>;

const NO_EVENT_MESSAGE = "지금 진행 중인 행운 스크래치 이벤트가 없어요.";
const TAX_MESSAGE = "5만 원이 넘는 상품은 제세공과금(22%)이 있어요.";

function PrizeImage({ prize, size = 48 }: Readonly<{ prize: LuckyPrizeSummary; size?: number }>) {
  return (
    <Image
      src={prize.imageUrl}
      alt=""
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-xl bg-slate-100 object-cover"
    />
  );
}

function SheetFrame({
  open,
  onClose,
  title,
  description,
  children,
}: Readonly<{ open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode }>) {
  return (
    <BottomSheet open={open} onClose={onClose}>
      <BottomSheetContent className="max-h-[85dvh]">
        <BottomSheetHeader title={title} description={description} />
        <div className="min-h-0 overflow-y-auto px-5 pt-3">{children}</div>
        <BottomSheetFooter className="pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
          <Button type="button" size="xl" className="w-full" onClick={onClose}>
            확인
          </Button>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  );
}

function PrizeTable({ event }: Readonly<{ event: NonNullable<LuckyPage["event"]> }>) {
  return (
    <ul className="flex flex-col gap-3">
      {event.prizes.map((prize) => (
        <li key={prize.id} className="flex items-center gap-3">
          <PrizeImage prize={prize} />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-bold text-(--base-color)">{prize.name}</span>
            <span className="block text-(--tertiary-color) tabular-nums">
              {formatWon(prize.valueWon)} 상당 · 총 {prize.totalQuantity}개 · {prize.remainingQuantity}개 남음
            </span>
            <span className="block text-(--tertiary-color) tabular-nums">
              당첨 확률 {formatProbability(prize.probabilityPpm)}
            </span>
          </span>
        </li>
      ))}
      {event.retryProbabilityPpm > 0 && (
        <li className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-(--primary-color) text-xl font-bold text-white"
          >
            ↻
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-bold text-(--base-color)">한 번 더</span>
            <span className="block text-(--tertiary-color) tabular-nums">
              같은 티켓에서 바로 한 번 더 긁어요 · 확률 {formatProbability(event.retryProbabilityPpm)}
            </span>
          </span>
        </li>
      )}
    </ul>
  );
}

function PhoneNotice({ phone, onEdit }: Readonly<{ phone: string | null; onEdit: () => void }>) {
  if (phone) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm break-keep text-(--base-color)">
        <span className="min-w-0 flex-1">
          연락받을 번호 <span className="ml-1 font-bold tabular-nums">{formatStaffPhone(phone)}</span>
        </span>
        <button type="button" className="shrink-0 font-semibold text-(--primary-color)" onClick={onEdit}>
          변경
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-(--surface-color) px-4 py-3 text-sm break-keep text-(--base-color)">
      <p>등록된 휴대폰 번호가 없어요. 상품을 받으려면 연락받을 번호를 등록해 주세요.</p>
      <Button type="button" size="sm" className="self-start" onClick={onEdit}>
        휴대폰 번호 등록
      </Button>
    </div>
  );
}

export default function LuckySheets({ page }: Readonly<{ page: LuckyPage }>) {
  const { event, wins } = page;
  const winNotice = page.winNotice;
  const phoneForm = useStaffPhone(wins?.phone ?? null, page.refresh);
  // 시트 위에 시트를 겹치지 않게, 지금 시트를 닫고 번호 시트를 연다
  const editPhone = () => {
    page.closeSheet();
    page.closeWinNotice();
    phoneForm.open();
  };

  return (
    <>
      <SheetFrame
        open={page.sheet === "prizes"}
        onClose={page.closeSheet}
        title="경품 안내"
        description={event ? "긁는 칸 한 번에 상품 하나까지 당첨될 수 있어요." : undefined}
      >
        {event ? <PrizeTable event={event} /> : <p className="text-sm text-(--tertiary-color)">{NO_EVENT_MESSAGE}</p>}
      </SheetFrame>

      <SheetFrame open={page.sheet === "rules"} onClose={page.closeSheet} title="이벤트 유의사항">
        {event ? (
          <div className="flex flex-col gap-4">
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm break-keep text-(--base-color)">
              {event.rules.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <PrizeTable event={event} />
          </div>
        ) : (
          <p className="text-sm text-(--tertiary-color)">{NO_EVENT_MESSAGE}</p>
        )}
      </SheetFrame>

      <SheetFrame
        open={page.sheet === "wins"}
        onClose={page.closeSheet}
        title="내 당첨 내역"
        description="상품은 그 차가 출차 완료된 뒤 운영팀이 연락드려요."
      >
        {page.winsError && <FieldError>{page.winsError}</FieldError>}
        {page.winsLoading && <p className="text-sm text-(--tertiary-color)">불러오는 중…</p>}
        {wins && (
          <div className="flex flex-col gap-3">
            <PhoneNotice phone={wins.phone} onEdit={editPhone} />
            {wins.items.length === 0 ? (
              <p className="py-4 text-center text-sm text-(--tertiary-color)">아직 당첨 내역이 없어요.</p>
            ) : (
              <ul className="flex flex-col">
                {wins.items.map((win) => (
                  <li key={win.scratchId} className="flex items-center gap-3 border-b py-3 last:border-b-0">
                    {win.prize && <PrizeImage prize={win.prize} size={40} />}
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-bold text-(--base-color)">
                        {win.prize?.name ?? "상품"}
                      </span>
                      <span className="block truncate text-(--tertiary-color) tabular-nums">
                        {formatDateTime(win.createdAt)} · {formatPlateNumber(win.session.plateNumber)}
                        {win.session.merchantName && ` · ${win.session.merchantName}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-(--primary-color)">{deliveryLabel(win)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </SheetFrame>

      <SheetFrame
        open={winNotice !== null}
        onClose={page.closeWinNotice}
        title={winNotice ? `축하해요! ${winNotice.name} 당첨` : "당첨"}
        description="이 차가 출차 완료되면 운영팀이 등록된 휴대폰 번호로 연락드려요."
      >
        {winNotice && (
          <div className="flex flex-col items-center gap-4">
            <PrizeImage prize={winNotice} size={120} />
            <p className="text-sm text-(--tertiary-color) tabular-nums">{formatWon(winNotice.valueWon)} 상당</p>
            <div className="w-full">
              {wins ? <PhoneNotice phone={wins.phone} onEdit={editPhone} /> : <p className="text-sm text-(--tertiary-color)">…</p>}
            </div>
            <p className="text-sm break-keep text-(--tertiary-color)">
              출차 완료 전에는 상품을 보내 드리지 않아요. 당첨은 내 당첨 내역에서 다시 볼 수 있어요.
            </p>
            {winNotice.valueWon > LUCKY_TAXABLE_VALUE_WON && (
              <p className="text-sm break-keep text-(--tertiary-color)">{TAX_MESSAGE}</p>
            )}
          </div>
        )}
      </SheetFrame>
      <PhoneSheet form={phoneForm} />
    </>
  );
}
