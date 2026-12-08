"use client";

import { Button } from "@makkigo/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useCloseOnAppBack } from "@/features/auth/hooks/useCloseOnAppBack";
import { useHiddenHeader } from "@/features/auth/hooks/useHiddenHeader";
import MerchantMapSheet from "@/features/merchant/components/MerchantMapSheet";
import MerchantPinCard from "@/features/merchant/components/MerchantPinCard";
import { useMapLocation } from "@/features/merchant/hooks/useMapLocation";
import { useMapMerchants } from "@/features/merchant/hooks/useMapMerchants";
import { useMerchantMapView } from "@/features/merchant/hooks/useMerchantMapView";
import { useMerchantPick } from "@/features/merchant/hooks/useMerchantPick";
import { useMerchantSheet } from "@/features/merchant/hooks/useMerchantSheet";
import { areaCenter, distanceMeters, merchantsInArea } from "@/features/merchant/merchantMapArea";
import { MERCHANT_MAP_USES_LOCATION } from "@/features/merchant/merchantMapConfig";
import {
  markDetailFromMap,
  markMapShown,
  markSearchFromMap,
} from "@/features/merchant/merchantMapNavigation.store";
import { nextSnapOnTap } from "@/features/merchant/merchantSheet";
import LocationConsentSheet from "@/features/valet/components/LocationConsentSheet";

import type { MapLocationStatus } from "@/features/merchant/hooks/useMapLocation";
import type { StartView } from "@/features/merchant/merchantMapArea";

const HOME_PATH = "/";
const SEARCH_PATH = "/merchants/search";
const FLOATING_SHADOW = "shadow-[0_2px_10px_rgba(3,9,15,0.12)]";
/** 내 위치 버튼과 목록 시트 · 업체 카드 사이 간격(px) */
const LOCATION_BUTTON_GAP = 12;

const START_DESCRIPTIONS: Record<Exclude<StartView["kind"], "myLocation">, string> = {
  selectedMerchant: "마지막에 고른 스토어 주변이에요",
  allMerchants: "발렛 스토어가 있는 곳을 모두 보여드려요",
  cityHall: "서울 시청 주변이에요",
};

const locationNotice = (status: MapLocationStatus, startKind: StartView["kind"] | null) => {
  if (status === "failed") {
    return {
      title: "내 위치를 가져오지 못했어요",
      description: "휴대폰 설정에서 마끼고의 위치 권한을 확인해 주세요",
      action: "다시 시도",
    };
  }
  if (status === "off" && startKind && startKind !== "myLocation") {
    return {
      title: "내 위치 없이 보고 있어요",
      description: START_DESCRIPTIONS[startKind],
      action: "내 위치 켜기",
    };
  }
  return null;
};

export default function MerchantMapScreen({
  kakaoMapAppKey,
}: Readonly<{ kakaoMapAppKey: string }>) {
  useHiddenHeader();
  const router = useRouter();
  const mapMerchants = useMapMerchants();
  const location = useMapLocation(MERCHANT_MAP_USES_LOCATION);
  // 시트를 끄는 동안 지도 · 내 위치 버튼이 따라오게(아래 effect 에서 채움).
  const followSheetRef = useRef<(height: number, settled: boolean) => void>(() => {});
  const { screenRef, searchBarRef, insetProbeRef, sheetRef, ...sheet } = useMerchantSheet({
    onHeightChange: (height, settled) => followSheetRef.current(height, settled),
  });
  const [selectedMerchantId, setSelectedMerchantId] = useState<number | null>(null);
  const selectedMerchant =
    mapMerchants.merchants?.find(({ id }) => id === selectedMerchantId) ?? null;
  const cardRef = useRef<HTMLElement>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const locationButtonRef = useRef<HTMLButtonElement>(null);
  const pick = useMerchantPick("map");
  // 목록 시트를 중간보다 올리면 지도는 중간일 때 그대로 둔다(펼치면 지도가 거의 안 보임).
  const shownSheetHeight = (height: number) => Math.min(height, sheet.heights?.middle ?? height);
  const coveredBottom = selectedMerchant
    ? cardHeight
    : sheet.heights
      ? shownSheetHeight(sheet.heights[sheet.snap])
      : 0;
  const { containerRef, ...view } = useMerchantMapView({
    appKey: kakaoMapAppKey,
    merchants: mapMerchants.merchants,
    fix: location.fix,
    startPaddingBottom: sheet.heights?.middle ?? 0,
    viewport: { top: sheet.mapTop, bottom: coveredBottom },
    onUserDragStart: () => sheet.setSnap("collapsed"),
    selectedMerchantId,
    onSelectMerchant: setSelectedMerchantId,
    onMapClick: () => setSelectedMerchantId(null),
  });

  useEffect(() => {
    followSheetRef.current = (height, settled) => {
      const shown = shownSheetHeight(height);
      const button = locationButtonRef.current;
      if (button) {
        button.style.transition = settled ? "" : "none";
        button.style.bottom = `${shown + LOCATION_BUTTON_GAP}px`;
      }
      view.followSheet(shown, settled);
    };
  });

  useEffect(() => {
    const card = cardRef.current;
    if (selectedMerchantId === null || !card) return;
    const observer = new ResizeObserver(() => setCardHeight(card.offsetHeight));
    observer.observe(card);
    return () => observer.disconnect();
  }, [selectedMerchantId]);

  /** 내 위치 버튼 · "내 위치 켜기": 마지막 위치로 바로 옮기고 새 위치를 받아 따라간다. */
  const showMyLocation = () => {
    if (location.locateMe()) view.followMe(location.position);
  };

  // 업체 정보 · 검색에서 지도로 돌아왔으면, 다음에 여는 것도 지도에서 연 것으로 새로 센다.
  useEffect(() => markMapShown(), []);

  const openMerchant = (merchantId: number) => {
    markDetailFromMap();
    router.push(`/merchants/${merchantId}`);
  };

  const openSearch = () => {
    const mapCenter = view.currentArea ? areaCenter(view.currentArea) : null;
    markSearchFromMap(
      location.position
        ? { point: location.position, isMyLocation: true }
        : mapCenter && { point: mapCenter, isMyLocation: false },
    );
    router.push(SEARCH_PATH);
  };

  const origin = view.searchedArea ? (location.position ?? areaCenter(view.searchedArea)) : null;
  const areaMerchants =
    view.searchedArea && origin && mapMerchants.merchants
      ? merchantsInArea(mapMerchants.merchants, view.searchedArea, origin)
      : null;

  // 안드로이드 뒤로 가기: 핀 카드를 닫거나 다 올린 목록을 내린 뒤에 페이지를 떠난다.
  useCloseOnAppBack(selectedMerchant !== null, () => setSelectedMerchantId(null));
  useCloseOnAppBack(
    areaMerchants !== null && selectedMerchant === null && sheet.snap === "expanded",
    () => sheet.setSnap("middle"),
  );

  const nearest =
    areaMerchants?.length === 0 && origin && mapMerchants.merchants
      ? (mapMerchants.merchants
          .map((merchant) => ({ merchant, distanceMeters: distanceMeters(origin, merchant) }))
          .reduce<{
            merchant: (typeof mapMerchants.merchants)[number];
            distanceMeters: number;
          } | null>(
            (best, item) => (!best || item.distanceMeters < best.distanceMeters ? item : best),
            null,
          ) ?? null)
      : null;
  // 목록을 다 펼쳐 지도가 안 보일 때만 숨긴다(업체 카드가 떠 있으면 카드 위).
  const locationButtonBottom =
    sheet.heights && (selectedMerchant || sheet.snap !== "expanded")
      ? coveredBottom + LOCATION_BUTTON_GAP
      : null;
  const isShowingMe = view.isFollowingMe && location.position !== null;
  const notice =
    location.status === "failed" || view.isAtStart
      ? locationNotice(location.status, view.startKind)
      : null;
  const errorMessage = mapMerchants.errorMessage ?? view.errorMessage;
  const isLoading = !errorMessage && view.state !== "ready";

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.replace(HOME_PATH);
  };

  const retry = () => {
    if (mapMerchants.errorMessage) mapMerchants.retry();
    if (view.errorMessage) view.retry();
  };

  return (
    <div
      ref={screenRef}
      className="fixed inset-0 mx-auto w-full max-w-[767px] overflow-hidden bg-[#eef0f3]"
    >
      <div
        ref={insetProbeRef}
        aria-hidden="true"
        className="invisible absolute h-(--safe-area-inset-bottom) w-0"
      />
      <section ref={containerRef} aria-label="발렛 스토어 지도" className="absolute inset-0" />

      {(isLoading || errorMessage) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
          {errorMessage ? (
            <>
              <p className="text-sm break-keep text-(--tertiary-color)">{errorMessage}</p>
              <Button type="button" variant="outline" onClick={retry}>
                다시 시도
              </Button>
            </>
          ) : (
            <output className="text-sm text-(--tertiary-color)">지도를 불러오고 있어요</output>
          )}
        </div>
      )}

      <div className="absolute inset-x-4 top-[max(1rem,var(--safe-area-inset-top))] z-20 flex flex-col items-center gap-2.5">
        <div
          ref={searchBarRef}
          className={`flex h-[52px] w-full items-center gap-0.5 rounded-xl bg-white pr-3.5 pl-1 ${FLOATING_SHADOW}`}
        >
          <button
            type="button"
            aria-label="홈으로 돌아가기"
            className="flex size-11 shrink-0 items-center justify-center text-(--base-color)"
            onClick={goBack}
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
          <button
            type="button"
            className="flex h-full min-w-0 flex-1 items-center gap-2 text-left"
            onClick={openSearch}
          >
            <span className="min-w-0 flex-1 truncate text-base text-slate-500">
              스토어명 또는 초성으로 검색
            </span>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#64748b"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </button>
        </div>

        {sheet.snap === "expanded" ? null : view.isAreaChanged ? (
          <button
            type="button"
            className="flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-[18px] text-sm font-bold whitespace-nowrap text-(--primary-color) shadow-[0_2px_10px_rgba(3,9,15,0.14)]"
            onClick={() => {
              view.searchHere();
              sheet.setSnap("middle");
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 11a8 8 0 1 0-2.3 5.7" />
              <path d="M20 4v7h-7" />
            </svg>
            이 지역에서 다시 찾기
          </button>
        ) : (
          notice && (
            <output
              className={`flex w-full items-center gap-2.5 rounded-xl bg-white py-2.5 pr-2.5 pl-3.5 ${FLOATING_SHADOW}`}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="text-[13px] font-bold text-(--base-color)">{notice.title}</span>
                <span className="text-xs break-keep text-slate-500">{notice.description}</span>
              </span>
              <button
                type="button"
                className="h-9 shrink-0 rounded-lg bg-[#eef4fc] px-3 text-[13px] font-bold whitespace-nowrap text-[#1b5db3]"
                onClick={showMyLocation}
              >
                {notice.action}
              </button>
            </output>
          )
        )}
      </div>

      {location.status !== "unavailable" && locationButtonBottom !== null && (
        <button
          ref={locationButtonRef}
          type="button"
          aria-label={location.status === "off" ? "내 위치 켜기" : "내 위치로 이동"}
          style={{ bottom: locationButtonBottom }}
          className={`absolute right-4 z-10 flex size-11 items-center justify-center rounded-full border border-slate-200 bg-white shadow-[0_2px_8px_rgba(3,9,15,0.12)] transition-[bottom] duration-250 ease-out active:bg-slate-50 ${
            isShowingMe ? "text-(--primary-color)" : "text-(--base-color)"
          }`}
          onClick={showMyLocation}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className={location.status === "locating" ? "animate-pulse" : undefined}
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
            {isShowingMe && <circle cx="12" cy="12" r="1.6" fill="currentColor" />}
          </svg>
        </button>
      )}

      {selectedMerchant && (
        <MerchantPinCard
          key={selectedMerchant.id}
          merchant={selectedMerchant}
          distanceMeters={
            location.position ? distanceMeters(location.position, selectedMerchant) : null
          }
          onClose={() => setSelectedMerchantId(null)}
          onOpenDetail={() => openMerchant(selectedMerchant.id)}
          onChoose={() => pick(selectedMerchant)}
          cardRef={cardRef}
        />
      )}

      {areaMerchants && !selectedMerchant && (
        <MerchantMapSheet
          sheetRef={sheetRef}
          style={sheet.style}
          snap={sheet.snap}
          merchants={areaMerchants}
          showsDistance={location.position !== null}
          nearest={nearest}
          onHeaderPointerDown={sheet.startDrag}
          onToggle={() => sheet.setSnap(nextSnapOnTap(sheet.snap))}
          onShowMap={() => sheet.setSnap("middle")}
          onFocusMerchant={(merchant) => {
            view.focus(merchant);
            sheet.setSnap("middle");
          }}
          onZoomOut={view.zoomOutAndSearch}
          onOpenMerchant={(merchant) => openMerchant(merchant.id)}
        />
      )}

      <LocationConsentSheet
        variant="map"
        open={location.consentSheet.open}
        isSending={location.consentSheet.isAgreeing}
        errorMessage={location.consentSheet.errorMessage}
        onAgreeAndSend={() => {
          // 동의하면 받은 위치로 옮기도록 따라가기를 켜 둔다.
          view.followMe(null);
          location.consentSheet.agree();
        }}
        onSendWithoutLocation={location.consentSheet.close}
        onClose={location.consentSheet.close}
      />
    </div>
  );
}
