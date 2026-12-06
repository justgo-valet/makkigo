"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import Image from "next/image";

import {
  DELIVERY_STATUS_LABELS,
  formatLuckyDateTime,
  formatPrizeValue,
  formatProbability,
} from "@/features/luckyScratch/luckyFormat";
import EditNumberSheet from "@/features/mypage/components/EditNumberSheet";

import type { LuckyScratchSheets as Sheets } from "@/features/luckyScratch/hooks/useLuckyScratchSheets";
import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts/luckyScratch";

const PHONE_EDIT_DESCRIPTION =
  "당첨 연락과 발렛 알림을 이 번호로 받아요. 마이페이지의 번호도 함께 바뀌어요.";
const NO_EVENT = "지금 진행 중인 행운 스크래치가 없어요";

function PrizeImage({ prize, size }: Readonly<{ prize: LuckyPrizeSummary; size: number }>) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-(--surface-color)"
      style={{ width: size, height: size }}
    >
      {prize.imageUrl ? (
        <Image src={prize.imageUrl} alt="" fill unoptimized className="object-contain p-1" />
      ) : (
        <Image
          src="/icons/ticket.svg"
          alt=""
          aria-hidden="true"
          width={size / 2}
          height={size / 2}
        />
      )}
    </span>
  );
}

function ScrollBody({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-6">{children}</div>;
}

function PrizesSheet({ sheets }: Readonly<{ sheets: Sheets }>) {
  const { event } = sheets;
  return (
    <BottomSheet open={sheets.sheet === "prizes"} onClose={sheets.closeSheet}>
      <BottomSheetContent className="max-h-[85dvh]">
        <BottomSheetHeader title="경품 안내" description={event?.title ?? NO_EVENT} />
        <ScrollBody>
          {event && (
            <ul className="flex flex-col divide-y divide-black/5">
              {event.prizes.map((prize) => (
                <li key={prize.id} className="flex items-center gap-3 py-3">
                  <PrizeImage prize={prize} size={56} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold break-keep text-(--base-color)">
                      {prize.name}
                    </span>
                    <span className="text-xs break-keep text-(--tertiary-color)">
                      {formatPrizeValue(prize.valueWon)} · 총{" "}
                      {prize.totalQuantity.toLocaleString("ko-KR")}개 ·{" "}
                      {prize.remainingQuantity > 0
                        ? `${prize.remainingQuantity.toLocaleString("ko-KR")}개 남음`
                        : "모두 나감"}
                    </span>
                    <span className="text-sm font-semibold text-(--primary-color)">
                      당첨 확률 {formatProbability(prize.probabilityPpm)}
                    </span>
                  </span>
                </li>
              ))}
              {event.retryProbabilityPpm > 0 && (
                <li className="flex flex-col gap-0.5 py-3">
                  <span className="font-semibold text-(--base-color)">한 번 더</span>
                  <span className="text-sm break-keep text-(--tertiary-color)">
                    같은 티켓에서 바로 한 번 더 긁어요 · 확률{" "}
                    {formatProbability(event.retryProbabilityPpm)}
                  </span>
                </li>
              )}
            </ul>
          )}
        </ScrollBody>
      </BottomSheetContent>
    </BottomSheet>
  );
}

function RulesSheet({ sheets }: Readonly<{ sheets: Sheets }>) {
  const { event, rules } = sheets;
  return (
    <BottomSheet open={sheets.sheet === "rules"} onClose={sheets.closeSheet}>
      <BottomSheetContent className="max-h-[85dvh]">
        <BottomSheetHeader title="이벤트 유의사항" description={event?.title ?? NO_EVENT} />
        <ScrollBody>
          {event && (
            <div className="flex flex-col gap-5">
              <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed break-keep text-(--tertiary-color)">
                {rules.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
              <table className="w-full text-left text-sm">
                <caption className="pb-2 text-left font-semibold text-(--base-color)">
                  상품 · 당첨 확률
                </caption>
                <thead className="text-xs text-(--tertiary-color)">
                  <tr className="border-b border-black/10">
                    <th scope="col" className="py-2 font-medium">
                      상품
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      수량
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      확률
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 text-(--base-color)">
                  {event.prizes.map((prize) => (
                    <tr key={prize.id}>
                      <th scope="row" className="py-2 font-normal break-keep">
                        {prize.name}
                        <span className="block text-xs text-(--tertiary-color)">
                          {formatPrizeValue(prize.valueWon)}
                        </span>
                      </th>
                      <td className="py-2 text-right tabular-nums">
                        {prize.totalQuantity.toLocaleString("ko-KR")}개
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {formatProbability(prize.probabilityPpm)}
                      </td>
                    </tr>
                  ))}
                  {event.retryProbabilityPpm > 0 && (
                    <tr>
                      <th scope="row" className="py-2 font-normal">
                        한 번 더
                      </th>
                      <td className="py-2 text-right">-</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatProbability(event.retryProbabilityPpm)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </ScrollBody>
      </BottomSheetContent>
    </BottomSheet>
  );
}

function WinsSheet({ sheets }: Readonly<{ sheets: Sheets }>) {
  const { wins } = sheets;
  return (
    <BottomSheet open={sheets.sheet === "wins"} onClose={sheets.closeSheet}>
      <BottomSheetContent className="max-h-[85dvh]">
        <BottomSheetHeader title="내 당첨 내역" />
        <ScrollBody>
          {wins.errorMessage && (
            <div className="flex flex-col items-center gap-3 py-6">
              <FieldError>{wins.errorMessage}</FieldError>
              <Button variant="outline" onClick={wins.retry}>
                다시 시도
              </Button>
            </div>
          )}
          {!wins.errorMessage && !wins.isLoading && wins.items.length === 0 && (
            <p className="py-8 text-center text-sm text-(--tertiary-color)">
              아직 당첨 내역이 없어요
            </p>
          )}
          <ul className="flex flex-col divide-y divide-black/5">
            {wins.items.map((item) => (
              <li key={item.scratchId} className="flex items-center gap-3 py-3">
                <PrizeImage prize={item.prize} size={48} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-semibold text-(--base-color)">
                    {item.prize.name}
                  </span>
                  <span className="text-xs tabular-nums text-(--tertiary-color)">
                    {formatLuckyDateTime(item.createdAt)} ·{" "}
                    {DELIVERY_STATUS_LABELS[item.deliveryStatus]}
                  </span>
                </span>
                {!item.phoneConfirmed && item.deliveryStatus === "PENDING" && (
                  <button
                    type="button"
                    className="shrink-0 cursor-pointer rounded-full bg-[#FFF4CC] px-3 py-1.5 text-xs font-semibold text-[#0E3366]"
                    onClick={() => sheets.openWin({ scratchId: item.scratchId, prize: item.prize })}
                  >
                    번호 확인 전 ›
                  </button>
                )}
              </li>
            ))}
          </ul>
        </ScrollBody>
      </BottomSheetContent>
    </BottomSheet>
  );
}

function WinSheet({ sheets }: Readonly<{ sheets: Sheets }>) {
  const { win } = sheets;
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
                className="absolute inset-0 rounded-full bg-[repeating-conic-gradient(rgba(245,197,24,0.45)_0_9deg,rgba(245,197,24,0)_9deg_18deg)] [mask:radial-gradient(circle,#000_30%,transparent_70%)] motion-safe:animate-[spin_6s_linear_infinite]"
              />
              <PrizeImage prize={win.prize} size={104} />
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
              <p className="w-full rounded-xl bg-[#FFF4CC] px-4 py-3 text-sm leading-relaxed break-keep text-[#0E3366]">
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

export default function LuckyScratchSheets({ sheets }: Readonly<{ sheets: Sheets }>) {
  return (
    <>
      <PrizesSheet sheets={sheets} />
      <RulesSheet sheets={sheets} />
      <WinsSheet sheets={sheets} />
      <WinSheet sheets={sheets} />
      {sheets.win && (
        <EditNumberSheet edit={sheets.phoneEdit} description={PHONE_EDIT_DESCRIPTION} />
      )}
    </>
  );
}
