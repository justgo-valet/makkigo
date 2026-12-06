"use client";

import { Button, FieldError } from "@makkigo/ui";
import Image from "next/image";

import { formatStaffPhone } from "@/libs/staff/contracts/phone";

import { deliveryLabel, formatDateTime, formatPlateNumber, formatProbability, formatWon } from "../formatters";

import type { LuckyWinsState } from "../hooks/luckyQueries";
import type { CurrentLuckyEvent, LuckyPrizeSummary } from "@/libs/luckyScratch/contracts";

// 행운 스크래치 화면의 탭 내용 · 당첨 안내가 함께 쓰는 조각들

function LuckyPrizeImage({ prize, size = 48 }: Readonly<{ prize: LuckyPrizeSummary; size?: number }>) {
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

// 경품: 상품마다 사진 · 이름 · 가액 · 수량 · 당첨 확률, 마지막 줄 "한 번 더"
function LuckyPrizeTable({ event }: Readonly<{ event: CurrentLuckyEvent }>) {
  return (
    <ul className="flex flex-col gap-3">
      {event.prizes.map((prize) => (
        <li key={prize.id} className="flex items-center gap-3">
          <LuckyPrizeImage prize={prize} />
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

// 유의사항: 어드민이 쓴 유의사항(기사용) + 상품 · 확률
function LuckyRules({ event }: Readonly<{ event: CurrentLuckyEvent }>) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm break-keep text-(--base-color)">
        {event.rules.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <LuckyPrizeTable event={event} />
    </div>
  );
}

// 연락받을 번호(당첨 안내 · 내 당첨)
function LuckyPhoneNotice({ phone, onEdit }: Readonly<{ phone: string | null; onEdit: () => void }>) {
  if (phone) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm break-keep text-(--base-color)">
        <span className="min-w-0 flex-1">
          연락받을 번호 <span className="ml-1 font-bold tabular-nums">{formatStaffPhone(phone)}</span>
        </span>
        <button type="button" className="shrink-0 font-bold text-(--primary-color)" onClick={onEdit}>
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

// 내 당첨: 연락받을 번호 · 당첨 목록(상품 · 시각 · 차 · 지급 상태)
function LuckyWins({ wins, onEditPhone }: Readonly<{ wins: LuckyWinsState; onEditPhone: () => void }>) {
  const { data } = wins;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm break-keep text-(--tertiary-color)">상품은 그 차가 출차 완료된 뒤 운영팀이 연락드려요.</p>
      {wins.errorMessage && <FieldError>{wins.errorMessage}</FieldError>}
      {wins.isLoading && <p className="text-sm text-(--tertiary-color)">불러오는 중…</p>}
      {data && (
        <>
          <LuckyPhoneNotice phone={data.phone} onEdit={onEditPhone} />
          {data.items.length === 0 ? (
            <p className="py-4 text-center text-sm text-(--tertiary-color)">아직 당첨 내역이 없어요.</p>
          ) : (
            <ul className="flex flex-col overflow-hidden rounded-2xl bg-white px-4">
              {data.items.map((win) => (
                <li key={win.scratchId} className="flex items-center gap-3 border-b py-3 last:border-b-0">
                  {win.prize && <LuckyPrizeImage prize={win.prize} size={40} />}
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-bold text-(--base-color)">{win.prize?.name ?? "상품"}</span>
                    <span className="block truncate text-(--tertiary-color) tabular-nums">
                      {formatDateTime(win.createdAt)} · {formatPlateNumber(win.session.plateNumber)}
                      {win.session.merchantName && ` · ${win.session.merchantName}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-(--primary-color)">{deliveryLabel(win)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export { LuckyPhoneNotice, LuckyPrizeImage, LuckyPrizeTable, LuckyRules, LuckyWins };
