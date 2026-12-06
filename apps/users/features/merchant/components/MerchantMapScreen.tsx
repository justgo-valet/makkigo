"use client";

import { Button } from "@makkigo/ui";
import { useRouter } from "next/navigation";

import { useHiddenHeader } from "@/features/auth/hooks/useHiddenHeader";
import { useMapLocation } from "@/features/merchant/hooks/useMapLocation";
import { useMapMerchants } from "@/features/merchant/hooks/useMapMerchants";
import { useMerchantMapView } from "@/features/merchant/hooks/useMerchantMapView";
import { areaCenter, merchantsInArea } from "@/features/merchant/merchantMapArea";
import { MERCHANT_MAP_USES_LOCATION } from "@/features/merchant/merchantMapConfig";
import LocationConsentSheet from "@/features/valet/components/LocationConsentSheet";

import type { MapLocationStatus } from "@/features/merchant/hooks/useMapLocation";
import type { StartView } from "@/features/merchant/merchantMapArea";

const HOME_PATH = "/";
const FLOATING_SHADOW = "shadow-[0_2px_10px_rgba(3,9,15,0.12)]";

const START_DESCRIPTIONS: Record<Exclude<StartView["kind"], "myLocation">, string> = {
  selectedMerchant: "마지막에 고른 업체 주변이에요",
  allMerchants: "발렛 업체가 있는 곳을 모두 보여드려요",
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
  const { containerRef, ...view } = useMerchantMapView({
    appKey: kakaoMapAppKey,
    merchants: mapMerchants.merchants,
    fix: location.fix,
  });

  const areaMerchants =
    view.searchedArea && mapMerchants.merchants
      ? merchantsInArea(
          mapMerchants.merchants,
          view.searchedArea,
          location.position ?? areaCenter(view.searchedArea),
        )
      : null;
  const notice = view.isAtStart ? locationNotice(location.status, view.startKind) : null;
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
    <div className="fixed inset-0 mx-auto w-full max-w-[767px] overflow-hidden bg-[#eef0f3]">
      <section ref={containerRef} aria-label="발렛 업체 지도" className="absolute inset-0" />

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

      <div className="absolute inset-x-4 top-[max(1rem,var(--safe-area-inset-top))] flex flex-col items-center gap-2.5">
        <div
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
          <p className="min-w-0 flex-1 truncate text-base text-slate-500">업체명, 지역으로 검색</p>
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
        </div>

        {view.isAreaChanged ? (
          <button
            type="button"
            className="flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-[18px] text-sm font-bold whitespace-nowrap text-(--primary-color) shadow-[0_2px_10px_rgba(3,9,15,0.14)]"
            onClick={view.searchHere}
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
                onClick={location.turnOn}
              >
                {notice.action}
              </button>
            </output>
          )
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col">
        {location.status !== "unavailable" && (
          <button
            type="button"
            aria-label={location.status === "on" ? "내 위치로 이동" : "내 위치 켜기"}
            disabled={location.status === "locating"}
            className={`mr-4 mb-3 flex size-11 items-center justify-center self-end rounded-full border border-slate-200 bg-white shadow-[0_2px_8px_rgba(3,9,15,0.12)] ${
              location.status === "on" ? "text-(--primary-color)" : "text-slate-400"
            }`}
            onClick={location.turnOn}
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
            >
              <circle cx="12" cy="12" r="6" />
              {location.status === "on" && <circle cx="12" cy="12" r="1.6" fill="currentColor" />}
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </svg>
          </button>
        )}

        {areaMerchants && (
          <section
            aria-label="이 지역 발렛 업체 목록"
            className="rounded-t-[20px] bg-white px-5 pt-3 pb-[calc(1.5rem+var(--safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
          >
            <div aria-hidden="true" className="mx-auto mb-3.5 h-1 w-9 rounded-full bg-slate-200" />
            <h1 className="text-lg font-bold text-(--base-color)" aria-live="polite">
              {areaMerchants.length > 0 ? (
                <>
                  이 지역 발렛 업체{" "}
                  <span className="text-(--primary-color)">{areaMerchants.length}곳</span>
                </>
              ) : (
                "이 지역엔 아직 발렛 업체가 없어요"
              )}
            </h1>
          </section>
        )}
      </div>

      <LocationConsentSheet
        variant="map"
        open={location.consentSheet.open}
        isSending={location.consentSheet.isAgreeing}
        errorMessage={location.consentSheet.errorMessage}
        onAgreeAndSend={location.consentSheet.agree}
        onSendWithoutLocation={location.consentSheet.close}
        onClose={location.consentSheet.close}
      />
    </div>
  );
}
