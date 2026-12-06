"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isSameArea, pickStartView, SEOUL_CITY_HALL } from "@/features/merchant/merchantMapArea";
import { createMyLocationElement, createPinElement } from "@/features/merchant/merchantPin";
import { useSelectedMerchant } from "@/features/merchant/selectedMerchant.store";
import { loadKakaoMaps } from "@/libs/kakao/loadKakaoMaps";

import type { LocationFix } from "@/features/merchant/hooks/useMapLocation";
import type { MapArea, MapPoint, StartView } from "@/features/merchant/merchantMapArea";
import type {
  KakaoCustomOverlay,
  KakaoLatLngBounds,
  KakaoMap,
  KakaoMapsApi,
} from "@/libs/kakao/loadKakaoMaps";
import type { MapMerchant } from "@/libs/merchant/contracts/merchantMap";

/** 카카오 지도 확대 수준. 5 는 축척 250m 쯤으로, 걸어서 갈 만한 주변이 한 화면에 들어옴. */
const NEARBY_LEVEL = 5;
const CITY_HALL_LEVEL = 6;
/** 이 수준부터(더 넓게 보면) 핀을 숫자 원으로 묶는다. */
const CLUSTER_MIN_LEVEL = 6;
/** 업체 전부를 보여줄 때 검색칸 · 아래 목록에 가리지 않게 둘 여백(px): 위 · 오른쪽 · 아래 · 왼쪽. */
const BOUNDS_PADDING = [96, 32, 160, 32] as const;
const CLUSTER_STYLES = [
  {
    width: "40px",
    height: "40px",
    lineHeight: "36px",
    borderRadius: "20px",
    border: "2px solid #fff",
    background: "rgba(33, 112, 214, 0.92)",
    boxShadow: "0 2px 6px rgba(3, 9, 15, 0.25)",
    color: "#fff",
    fontSize: "14px",
    fontWeight: "700",
    textAlign: "center",
  },
];

type AreaSync = "idle" | "start" | "search";

interface MapHandle {
  maps: KakaoMapsApi;
  map: KakaoMap;
  syncArea: (mode: AreaSync) => void;
}

interface MapAreas {
  /** 지금 화면에 보이는 범위 */
  current: MapArea;
  /** 목록을 만든 범위(처음 위치 또는 "이 지역에서 다시 찾기") */
  searched: MapArea;
  /** `searched` 가 처음 위치 그대로인지 */
  isStart: boolean;
}

const toArea = (bounds: KakaoLatLngBounds): MapArea => {
  const southWest = bounds.getSouthWest();
  const northEast = bounds.getNorthEast();
  return {
    south: southWest.getLat(),
    west: southWest.getLng(),
    north: northEast.getLat(),
    east: northEast.getLng(),
  };
};

const toLatLng = (maps: KakaoMapsApi, { latitude, longitude }: MapPoint) =>
  new maps.LatLng(latitude, longitude);

const applyStartView = (maps: KakaoMapsApi, map: KakaoMap, view: StartView) => {
  if (view.kind === "allMerchants" && view.points.length > 1) {
    const bounds = new maps.LatLngBounds();
    for (const point of view.points) bounds.extend(toLatLng(maps, point));
    map.setBounds(bounds, ...BOUNDS_PADDING);
    return;
  }

  const center = view.kind === "allMerchants" ? view.points[0] : view.center;
  map.setLevel(view.kind === "cityHall" ? CITY_HALL_LEVEL : NEARBY_LEVEL);
  if (center) map.setCenter(toLatLng(maps, center));
};

interface MerchantMapViewOptions {
  appKey: string;
  merchants: readonly MapMerchant[] | null;
  fix: LocationFix | null;
}

/**
 * 업체 찾기 지도. 업체 목록을 받은 뒤 시작 위치(→ `pickStartView`)로 지도를 만들고,
 * 핀은 업체 전부를 올리되 넓게 보면 묶는다. 목록은 `searchedArea` 기준이며, 지도를 옮기면
 * `isAreaChanged` 가 켜져 "이 지역에서 다시 찾기"(`searchHere`)를 보여준다.
 */
const useMerchantMapView = ({ appKey, merchants, fix }: MerchantMapViewOptions) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const myLocationOverlayRef = useRef<KakaoCustomOverlay | null>(null);
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [loadError, setLoadError] = useState<{ retryKey: number; message: string } | null>(null);
  const [startKind, setStartKind] = useState<StartView["kind"] | null>(null);
  const [areas, setAreas] = useState<MapAreas | null>(null);
  const hasMerchants = merchants !== null;

  const readStartView = useEffectEvent(() =>
    pickStartView({
      myLocation: fix?.position ?? null,
      selectedMerchantId: useSelectedMerchant.getState().merchant?.id ?? null,
      merchants: merchants ?? [],
    }),
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!hasMerchants || !container) return;

    let cancelled = false;
    let removeIdleListener: (() => void) | null = null;

    const createMap = async () => {
      try {
        const maps = await loadKakaoMaps(appKey);
        await useSelectedMerchant.persist.rehydrate();
        if (cancelled) return;

        const startView = readStartView();
        const map = new maps.Map(container, {
          center: toLatLng(maps, SEOUL_CITY_HALL),
          level: CITY_HALL_LEVEL,
        });
        applyStartView(maps, map, startView);

        const syncArea = (mode: AreaSync) => {
          const area = toArea(map.getBounds());
          setAreas((previous) => {
            if (mode !== "idle")
              return { current: area, searched: area, isStart: mode === "start" };
            return previous && { ...previous, current: area };
          });
        };
        const handleIdle = () => syncArea("idle");
        maps.event.addListener(map, "idle", handleIdle);
        removeIdleListener = () => maps.event.removeListener(map, "idle", handleIdle);

        syncArea("start");
        setStartKind(startView.kind);
        setHandle({ maps, map, syncArea });
      } catch (error) {
        if (cancelled) return;
        setLoadError({
          retryKey,
          message: error instanceof Error ? error.message : "지도를 불러오지 못했어요.",
        });
      }
    };

    void createMap();

    return () => {
      cancelled = true;
      removeIdleListener?.();
      myLocationOverlayRef.current?.setMap(null);
      myLocationOverlayRef.current = null;
      container.replaceChildren();
    };
  }, [appKey, hasMerchants, retryKey]);

  useEffect(() => {
    if (!handle || !merchants) return;

    const { maps, map } = handle;
    const overlays = merchants.map(
      (merchant) =>
        new maps.CustomOverlay({
          position: toLatLng(maps, merchant),
          content: createPinElement(merchant.name),
          yAnchor: 1,
        }),
    );
    const clusterer = new maps.MarkerClusterer({
      map,
      averageCenter: true,
      minLevel: CLUSTER_MIN_LEVEL,
      gridSize: 60,
      minClusterSize: 2,
      styles: CLUSTER_STYLES,
    });
    clusterer.addMarkers(overlays);

    return () => {
      clusterer.clear();
      for (const overlay of overlays) overlay.setMap(null);
    };
  }, [handle, merchants]);

  const showFix = useEffectEvent((nextFix: LocationFix) => {
    if (!handle) return;

    const { maps, map, syncArea } = handle;
    const position = toLatLng(maps, nextFix.position);
    if (myLocationOverlayRef.current) {
      myLocationOverlayRef.current.setPosition(position);
    } else {
      myLocationOverlayRef.current = new maps.CustomOverlay({
        map,
        position,
        content: createMyLocationElement(),
        xAnchor: 0.5,
        yAnchor: 0.5,
        zIndex: 1,
      });
    }

    // 처음 들어와 자동으로 받은 위치는, 그사이 사용자가 지도를 옮겼으면 따라가지 않는다.
    const hasUserMoved =
      areas !== null && (!areas.isStart || !isSameArea(areas.current, areas.searched));
    if (nextFix.source === "auto" && hasUserMoved) return;

    map.setLevel(NEARBY_LEVEL);
    map.setCenter(position);
    syncArea(nextFix.source === "auto" ? "start" : "search");
    if (nextFix.source === "auto") setStartKind("myLocation");
  });

  useEffect(() => {
    if (!fix || !handle) return;
    // 지도를 옮긴 뒤 범위를 읽어 목록 범위로 삼는다(지도 쪽 변화라 다음 그림 차례에 반영).
    const frame = window.requestAnimationFrame(() => showFix(fix));
    return () => window.cancelAnimationFrame(frame);
  }, [fix, handle]);

  const state = loadError?.retryKey === retryKey ? "error" : handle ? "ready" : "loading";

  return {
    containerRef,
    state,
    errorMessage: state === "error" ? (loadError?.message ?? null) : null,
    retry: () => setRetryKey((key) => key + 1),
    startKind,
    searchedArea: areas?.searched ?? null,
    isAreaChanged: areas !== null && !isSameArea(areas.current, areas.searched),
    isAtStart: areas?.isStart ?? true,
    searchHere: () => handle?.syncArea("search"),
  };
};

export { useMerchantMapView };
