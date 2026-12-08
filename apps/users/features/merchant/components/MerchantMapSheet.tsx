"use client";

import Image from "next/image";

import { formatAddress, formatBaseFee, formatDistance } from "@/features/merchant/formatters";

import type { SheetSnap } from "@/features/merchant/merchantSheet";
import type { MapMerchant } from "@/libs/merchant/contracts/merchantMap";
import type { PointerEvent as ReactPointerEvent, Ref } from "react";

interface AreaMerchant {
  merchant: MapMerchant;
  distanceMeters: number;
}

interface MerchantMapSheetProps {
  sheetRef: Ref<HTMLElement>;
  /** 높이(펼침)와 지금 높이만큼 내린 위치. 재기 전에는 없음(숨김) */
  style: { height: number; transform: string } | undefined;
  snap: SheetSnap;
  merchants: readonly AreaMerchant[];
  /** 내 위치를 알면 거리를 보이고 "가까운 순", 모르면 "지도 가운데에서 가까운 순" */
  showsDistance: boolean;
  /** 이 지역에 업체가 없을 때 보여줄 가장 가까운 업체 */
  nearest: AreaMerchant | null;
  onHeaderPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onToggle: () => void;
  onShowMap: () => void;
  onFocusMerchant: (merchant: MapMerchant) => void;
  onZoomOut: () => void;
  /** 목록 칸을 눌렀을 때(업체 정보 페이지로) */
  onOpenMerchant: (merchant: MapMerchant) => void;
}

function MerchantRow({
  merchant,
  distance,
  onOpen,
}: Readonly<{ merchant: MapMerchant; distance: string | null; onOpen: () => void }>) {
  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 py-3.5 text-left"
      onClick={onOpen}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate text-[15px] font-bold text-(--base-color)">
            {merchant.name}
          </span>
          {distance && <span className="shrink-0 text-xs text-slate-500">{distance}</span>}
        </div>
        <span className="truncate text-[13px] text-slate-500">{formatAddress(merchant)}</span>
        {merchant.feeRange && (
          <span className="mt-0.5 self-start rounded-md bg-[#eef4fc] px-2 py-[3px] text-xs font-medium text-[#1b5db3]">
            {formatBaseFee(merchant.feeRange)}
          </span>
        )}
      </div>
      {merchant.photoUrl && (
        <Image
          src={merchant.photoUrl}
          alt=""
          width={72}
          height={72}
          unoptimized
          className="size-[72px] shrink-0 rounded-lg bg-[#e8edf3] object-cover"
        />
      )}
    </button>
  );
}

export default function MerchantMapSheet({
  sheetRef,
  style,
  snap,
  merchants,
  showsDistance,
  nearest,
  onHeaderPointerDown,
  onToggle,
  onShowMap,
  onFocusMerchant,
  onZoomOut,
  onOpenMerchant,
}: Readonly<MerchantMapSheetProps>) {
  const isEmpty = merchants.length === 0;
  const isExpanded = snap === "expanded";
  const isCollapsed = snap === "collapsed";

  return (
    <>
      <section
        ref={sheetRef}
        aria-label="이 지역 발렛 스토어 목록"
        style={style ?? { visibility: "hidden" }}
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-[20px] bg-white shadow-[0_-8px_24px_rgba(0,0,0,0.12)] transition-transform duration-250 ease-out"
      >
        <div className="shrink-0 touch-none px-5 select-none" onPointerDown={onHeaderPointerDown}>
          <button
            type="button"
            aria-label={isExpanded ? "목록 작게 보기" : "목록 크게 보기"}
            aria-expanded={isExpanded}
            className="flex h-7 w-full items-start justify-center pt-3"
            onClick={(event) => {
              // 끌기 · 누르기는 머리 전체의 포인터 처리가 맡고, 키보드(Enter · Space)만 여기서.
              if (event.detail === 0) onToggle();
            }}
          >
            <span aria-hidden="true" className="h-1 w-9 rounded-full bg-slate-200" />
          </button>
          {isEmpty ? (
            <div className="flex flex-col items-center gap-1.5 pt-1 pb-3 text-center">
              <h1 className="text-[17px] font-bold text-(--base-color)" aria-live="polite">
                이 지역엔 아직 발렛 스토어가 없어요
              </h1>
              <p className="text-[13px] break-keep text-slate-500">
                지도를 넓히거나 스토어명으로 검색해 보세요
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1 pt-1 pb-2">
              <div className="flex items-baseline justify-between gap-3">
                <h1 className="text-lg font-bold text-(--base-color)" aria-live="polite">
                  이 지역 발렛 스토어{" "}
                  <span className="text-(--primary-color)">{merchants.length}곳</span>
                </h1>
                {!isCollapsed && (
                  <span className="shrink-0 text-[13px] text-slate-500">
                    {showsDistance ? "가까운 순" : "지도 가운데에서 가까운 순"}
                  </span>
                )}
              </div>
              {isCollapsed && <p className="text-[13px] text-slate-500">위로 올려서 목록 보기</p>}
            </div>
          )}
        </div>

        <div
          className={`min-h-0 flex-1 px-5 ${
            isExpanded
              ? "overflow-y-auto overscroll-contain pb-[calc(5.5rem+var(--safe-area-inset-bottom))]"
              : "overflow-hidden"
          }`}
          aria-hidden={isCollapsed}
        >
          {isEmpty ? (
            <div className="flex flex-col gap-4 pt-3">
              {nearest && (
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-bold text-slate-500">가장 가까운 발렛 스토어</p>
                  <button
                    type="button"
                    aria-label={`${nearest.merchant.name}, ${formatDistance(nearest.distanceMeters)}, 지도를 이 스토어 주변으로 옮기기`}
                    className="flex items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-3 text-left"
                    onClick={() => onFocusMerchant(nearest.merchant)}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-[15px] font-bold text-(--base-color)">
                          {nearest.merchant.name}
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">
                          {formatDistance(nearest.distanceMeters)}
                        </span>
                      </span>
                      <span className="truncate text-[13px] text-slate-500">
                        {formatAddress(nearest.merchant)}
                      </span>
                    </span>
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </button>
                </div>
              )}
              <button
                type="button"
                className="flex h-[52px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 text-[15px] font-bold text-(--base-color)"
                onClick={onZoomOut}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5M8 11h6" />
                </svg>
                지도 넓혀 보기
              </button>
            </div>
          ) : (
            <ul className="flex flex-col">
              {merchants.map(({ merchant, distanceMeters }) => (
                <li key={merchant.id} className="border-b border-slate-100 last:border-b-0">
                  <MerchantRow
                    merchant={merchant}
                    distance={showsDistance ? formatDistance(distanceMeters) : null}
                    onOpen={() => onOpenMerchant(merchant)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {isExpanded && (
        <button
          type="button"
          className="absolute bottom-[calc(1.75rem+var(--safe-area-inset-bottom))] left-1/2 z-20 flex h-11 -translate-x-1/2 items-center gap-1.5 rounded-full bg-(--base-color) px-[18px] text-sm font-bold whitespace-nowrap text-white shadow-[0_4px_14px_rgba(3,9,15,0.24)]"
          onClick={onShowMap}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
          지도 보기
        </button>
      )}
    </>
  );
}
