"use client";

import { FieldError } from "@makkigo/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useHiddenHeader } from "@/features/auth/hooks/useHiddenHeader";
import { formatDistance } from "@/features/merchant/formatters";
import { useMapMerchants } from "@/features/merchant/hooks/useMapMerchants";
import { useMerchantSearch } from "@/features/merchant/hooks/useMerchantSearch";
import {
  focusOnMap,
  markDetailFromMap,
  useMerchantMapNavigation,
} from "@/features/merchant/merchantMapNavigation.store";
import { highlightName, rankSearchResults } from "@/features/merchant/merchantSearchResults";

import type { MerchantSearchResult } from "@/features/merchant/merchantSearchResults";

const MAP_PATH = "/merchants";

const MESSAGES = {
  idle: "스토어명이나 초성을 입력해 주세요",
  loading: "검색하고 있어요",
  empty: "검색 결과가 없어요",
} as const;

function ResultRow({
  result,
  keyword,
  showsDistance,
  onSelect,
}: Readonly<{
  result: MerchantSearchResult;
  keyword: string;
  showsDistance: boolean;
  onSelect: () => void;
}>) {
  const { merchant, distanceMeters } = result;
  const name = highlightName(merchant.name, keyword);

  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 py-3.5 text-left"
      onClick={onSelect}
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#eef4fc]"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#2170d6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-bold text-(--base-color)">
          {name.before}
          {name.match && (
            <mark className="bg-transparent text-(--primary-color)">{name.match}</mark>
          )}
          {name.after}
        </span>
        <span className="truncate text-[13px] text-slate-500">{merchant.address}</span>
      </span>
      {showsDistance && distanceMeters !== null && (
        <span className="shrink-0 text-xs text-slate-500">{formatDistance(distanceMeters)}</span>
      )}
    </button>
  );
}

/**
 * 업체 검색 화면(시안 ⑥). 업체명 · 초성으로 모든 업체(등록 기사가 없는 곳 포함)를 찾는다.
 * 지도에 있는 업체를 누르면 지도로 돌아가 그 업체 카드를, 지도에 없는 업체는 업체 정보 페이지를 연다.
 */
export default function MerchantSearchScreen() {
  useHiddenHeader();
  const router = useRouter();
  const search = useMerchantSearch();
  const mapMerchants = useMapMerchants();
  const origin = useMerchantMapNavigation((state) => state.searchOrigin);
  const inputRef = useRef<HTMLInputElement>(null);

  // 지도의 검색칸을 누르고 들어오므로 바로 입력하게.
  useEffect(() => inputRef.current?.focus(), []);

  const results =
    search.view === "results"
      ? rankSearchResults(search.merchants, mapMerchants.merchants ?? [], origin?.point ?? null)
      : [];
  const onMapIds = results.flatMap(({ mapMerchant }) => (mapMerchant ? [mapMerchant.id] : []));

  const backToMap = () => {
    if (useMerchantMapNavigation.getState().searchFromMap) router.back();
    else router.replace(MAP_PATH);
  };

  const select = ({ merchant, mapMerchant }: MerchantSearchResult) => {
    if (mapMerchant) {
      focusOnMap({ kind: "merchant", merchantId: mapMerchant.id });
      backToMap();
      return;
    }
    // 지도에 없는 업체(등록 기사가 없는 곳 등)는 업체 정보에서 안내한다. 검색 화면 자리를 바꿔 넣어
    // 업체 정보에서 뒤로 가면 지도로 돌아가게.
    if (useMerchantMapNavigation.getState().searchFromMap) markDetailFromMap();
    router.replace(`/merchants/${merchant.id}`);
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col bg-white">
      <div className="flex shrink-0 items-center gap-1 pt-3 pb-3">
        <button
          type="button"
          aria-label="지도로 돌아가기"
          className="-ml-2 flex size-11 shrink-0 items-center justify-center text-(--base-color)"
          onClick={backToMap}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-(--primary-color) pr-1.5 pl-3.5">
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            aria-label="스토어 검색어"
            placeholder="스토어명 또는 초성으로 검색"
            ref={inputRef}
            className="min-w-0 flex-1 bg-transparent text-base text-(--base-color) outline-none placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden"
            value={search.keyword}
            onChange={(event) => search.changeKeyword(event.target.value)}
          />
          {search.keyword && (
            <button
              type="button"
              aria-label="검색어 지우기"
              className="flex size-9 shrink-0 items-center justify-center"
              onClick={() => search.changeKeyword("")}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="#cbd5e1" />
                <path d="M9 9l6 6M15 9l-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {search.view === "results" ? (
        <>
          <div className="flex shrink-0 items-baseline justify-between gap-3 pt-1 pb-1.5">
            <h1 className="text-[15px] font-bold text-(--base-color)" aria-live="polite">
              검색 결과 <span className="text-(--primary-color)">{results.length}곳</span>
            </h1>
            {origin && onMapIds.length > 1 && (
              <span className="shrink-0 text-[13px] text-slate-500">
                {origin.isMyLocation ? "가까운 순" : "지도 가운데에서 가까운 순"}
              </span>
            )}
          </div>
          <ul className="flex flex-col">
            {results.map((result) => (
              <li key={result.merchant.id} className="border-b border-slate-100 last:border-b-0">
                <ResultRow
                  result={result}
                  keyword={search.keyword}
                  showsDistance={origin?.isMyLocation ?? false}
                  onSelect={() => select(result)}
                />
              </li>
            ))}
          </ul>
          {onMapIds.length > 0 && (
            <button
              type="button"
              className="mx-auto mt-5 mb-[calc(1.5rem+var(--safe-area-inset-bottom))] flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-[18px] text-sm font-bold whitespace-nowrap text-(--primary-color)"
              onClick={() => {
                focusOnMap({ kind: "merchants", merchantIds: onMapIds });
                backToMap();
              }}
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
              결과 {onMapIds.length}곳 지도에서 보기
            </button>
          )}
        </>
      ) : search.view === "error" ? (
        <FieldError className="py-8 text-center text-sm">{search.errorMessage}</FieldError>
      ) : (
        <output className="block py-8 text-center text-sm text-(--tertiary-color)">
          {MESSAGES[search.view]}
        </output>
      )}
    </div>
  );
}
