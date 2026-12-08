"use client";

import { Button } from "@makkigo/ui";
import Image from "next/image";

import FeePolicyTable from "@/features/merchant/components/FeePolicyTable";
import { formatAddress, formatDistance } from "@/features/merchant/formatters";

import type { MapMerchant } from "@/libs/merchant/contracts/merchantMap";
import type { Ref } from "react";

interface MerchantPinCardProps {
  merchant: MapMerchant;
  /** 내 위치에서 거리(m). 모르면 `null` */
  distanceMeters: number | null;
  onClose: () => void;
  onOpenDetail: () => void;
  onChoose: () => void;
  /** 카드 높이를 재려고(내 위치 버튼 · 지도 가운데를 카드 위로) */
  cardRef?: Ref<HTMLElement>;
}

/** 지도에서 핀을 눌렀을 때 목록 시트 대신 뜨는 업체 카드(시안 ④). */
export default function MerchantPinCard({
  merchant,
  distanceMeters,
  onClose,
  onOpenDetail,
  onChoose,
  cardRef,
}: Readonly<MerchantPinCardProps>) {
  return (
    <section
      ref={cardRef}
      aria-label={`${merchant.name} 스토어 카드`}
      className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-[20px] bg-white px-5 pt-3 pb-[calc(1.5rem+var(--safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.12)] animate-in slide-in-from-bottom-4 fade-in duration-200 ease-out"
    >
      <div aria-hidden="true" className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-slate-200" />
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 text-[19px] font-bold break-keep text-(--base-color)">
          {merchant.name}
        </h2>
        <button
          type="button"
          aria-label="스토어 카드 닫기"
          className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-slate-500"
          onClick={onClose}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <p className="mt-1 text-[13px] break-keep text-slate-500">
        {formatAddress(merchant)}
        {distanceMeters !== null && (
          <>
            {" · "}
            <span className="font-medium text-(--base-color)">
              내 위치에서 {formatDistance(distanceMeters)}
            </span>
          </>
        )}
      </p>

      {merchant.photoUrl && (
        <Image
          src={merchant.photoUrl}
          alt={`${merchant.name} 사진`}
          width={112}
          height={80}
          unoptimized
          className="mt-3.5 h-20 w-28 rounded-lg bg-[#e8edf3] object-cover"
        />
      )}

      {merchant.feeRange && (
        <div className="mt-3.5">
          <FeePolicyTable feeRange={merchant.feeRange} showsNote={false} />
        </div>
      )}

      <div className="mt-5 flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-[52px] flex-1 text-[15px] font-bold"
          onClick={onOpenDetail}
        >
          스토어 정보
        </Button>
        <Button type="button" className="h-[52px] flex-2 text-base font-bold" onClick={onChoose}>
          이 스토어 선택하기
        </Button>
      </div>
    </section>
  );
}
