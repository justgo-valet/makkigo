"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isSameArea, pickStartView, SEOUL_CITY_HALL } from "@/features/merchant/merchantMapArea";
import { saveMapView, takeMapEntry } from "@/features/merchant/merchantMapNavigation.store";
import { createMyLocationElement, createPinButton } from "@/features/merchant/merchantPin";
import { useSelectedMerchant } from "@/features/merchant/selectedMerchant.store";
import { loadKakaoMaps } from "@/libs/kakao/loadKakaoMaps";

import type { LocationFix } from "@/features/merchant/hooks/useMapLocation";
import type { MapArea, MapPoint, StartView } from "@/features/merchant/merchantMapArea";
import type { SavedMapView } from "@/features/merchant/merchantMapNavigation.store";
import type {
  KakaoCustomOverlay,
  KakaoLatLng,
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
/** 업체 전부를 보여줄 때 검색칸 · 옆에 둘 여백(px). 아래는 목록 시트 높이만큼. */
const BOUNDS_PADDING_TOP = 96;
const BOUNDS_PADDING_SIDE = 32;
/** "지도 넓혀 보기" 한 번에 넓히는 수준 */
const ZOOM_OUT_STEP = 2;
const MAX_LEVEL = 14;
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

const centerAt = (maps: KakaoMapsApi, map: KakaoMap, point: MapPoint, level: number) => {
  map.setLevel(level);
  map.setCenter(toLatLng(maps, point));
};

/** 지도에서 가리지 않는 칸: 위는 검색칸 아래, 아래는 목록 시트 · 업체 카드 높이(px) */
interface MapViewport {
  top: number;
  bottom: number;
}

/**
 * 점이 가리지 않는 칸의 가운데에 오게 하는 지도 중심. 지도 영역은 화면 전체라
 * 그냥 가운데에 두면 시트 윗변 근처에 걸린다.
 */
const centerShownAt = (
  maps: KakaoMapsApi,
  map: KakaoMap,
  point: MapPoint,
  containerHeight: number,
  { top, bottom }: MapViewport,
) => {
  const projection = map.getProjection();
  const at = projection.containerPointFromCoords(toLatLng(maps, point));
  const shownY = (top + containerHeight - bottom) / 2;
  return projection.coordsFromContainerPoint(
    new maps.Point(at.x, at.y + containerHeight / 2 - shownY),
  );
};

/** 점들이 검색칸 · 목록 시트에 가리지 않고 다 보이게. 하나면 그 주변. */
const fitPoints = (
  maps: KakaoMapsApi,
  map: KakaoMap,
  points: readonly MapPoint[],
  paddingBottom: number,
) => {
  const [first] = points;
  if (!first) return;
  if (points.length === 1) {
    centerAt(maps, map, first, NEARBY_LEVEL);
    return;
  }

  const bounds = new maps.LatLngBounds();
  for (const point of points) bounds.extend(toLatLng(maps, point));
  map.setBounds(
    bounds,
    BOUNDS_PADDING_TOP,
    BOUNDS_PADDING_SIDE,
    paddingBottom + BOUNDS_PADDING_SIDE,
    BOUNDS_PADDING_SIDE,
  );
};

const applyStartView = (
  maps: KakaoMapsApi,
  map: KakaoMap,
  view: StartView,
  paddingBottom: number,
) => {
  if (view.kind === "allMerchants") {
    fitPoints(maps, map, view.points, paddingBottom);
    return;
  }
  centerAt(maps, map, view.center, view.kind === "cityHall" ? CITY_HALL_LEVEL : NEARBY_LEVEL);
};

/**
 * 지도를 새로 그릴 때 보여줄 곳: 검색에서 고른 업체 · 결과 → 떠나기 전에 보던 화면 → 시작 위치.
 */
type MapEntry =
  | { kind: "start"; view: StartView }
  | { kind: "restore"; saved: SavedMapView }
  | { kind: "focusMerchant"; merchant: MapMerchant }
  | { kind: "focusMerchants"; points: MapPoint[] };

interface MerchantMapViewOptions {
  appKey: string;
  merchants: readonly MapMerchant[] | null;
  fix: LocationFix | null;
  /** 처음 업체 전부를 보여줄 때 아래 목록 시트에 가리지 않게 둘 높이(px) */
  startPaddingBottom: number;
  /** 지금 가리지 않는 칸. 내 위치를 따라가는 중이면 이 칸 가운데에 둔다. */
  viewport: MapViewport;
  /** 사용자가 지도를 끌기 시작할 때(목록 시트를 접으려고) */
  onUserDragStart: () => void;
  /** 고른 핀(업체 카드를 띄운 업체) */
  selectedMerchantId: number | null;
  onSelectMerchant: (merchantId: number) => void;
  /** 핀이 아닌 지도 바탕을 눌렀을 때 */
  onMapClick: () => void;
}

interface Pin {
  overlay: KakaoCustomOverlay;
  element: HTMLElement;
}

const SELECTED_PIN_Z_INDEX = 3;

/**
 * 업체 찾기 지도. 업체 목록을 받은 뒤 시작 위치(→ `MapEntry`)로 지도를 만들고,
 * 핀은 업체 전부를 올리되 넓게 보면 묶는다. 목록은 `searchedArea` 기준이며, 지도를 옮기면
 * `isAreaChanged` 가 켜져 "이 지역에서 다시 찾기"(`searchHere`)를 보여준다.
 *
 * 내 위치 따라가기(네이버 지도처럼): 내 위치 버튼 · 처음 받은 위치로 켜지고, 그동안 내 위치를
 * 가리지 않는 칸 가운데에 둔다(시트를 끌거나 높이가 바뀌어도). 지도를 끌거나, 핀 · 목록의 업체를
 * 고르거나, 넓혀 보면 꺼진다. 따라가는 동안 지도가 옮겨지면 목록도 그 범위로 다시 찾는다.
 */
const useMerchantMapView = ({
  appKey,
  merchants,
  fix,
  startPaddingBottom,
  viewport,
  onUserDragStart,
  selectedMerchantId,
  onSelectMerchant,
  onMapClick,
}: MerchantMapViewOptions) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const myLocationOverlayRef = useRef<KakaoCustomOverlay | null>(null);
  const myPositionRef = useRef<MapPoint | null>(null);
  const followingRef = useRef(false);
  /** 부드럽게 옮기는 중: 멈추면(idle) 목록을 그 범위로 다시 찾는다. */
  const searchOnIdleRef = useRef(false);
  const pinsRef = useRef(new Map<number, Pin>());
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [loadError, setLoadError] = useState<{ retryKey: number; message: string } | null>(null);
  const [startKind, setStartKind] = useState<StartView["kind"] | null>(null);
  const [areas, setAreas] = useState<MapAreas | null>(null);
  const [isFollowingMe, setIsFollowingMe] = useState(false);
  const hasMerchants = merchants !== null;

  const setFollowing = (following: boolean) => {
    followingRef.current = following;
    setIsFollowingMe(following);
  };

  const shownCenter = ({ maps, map }: MapHandle, point: MapPoint, shown = viewport) =>
    centerShownAt(maps, map, point, containerRef.current?.clientHeight ?? 0, shown);

  /** 지도 중심을 옮기고 목록을 그 범위로 다시 찾는다. 부드럽게면 멈춘 뒤에. */
  const moveCenter = ({ map, syncArea }: MapHandle, target: KakaoLatLng, smooth: boolean) => {
    const projection = map.getProjection();
    const from = projection.containerPointFromCoords(map.getCenter());
    const to = projection.containerPointFromCoords(target);
    if (!smooth || Math.hypot(to.x - from.x, to.y - from.y) < 1) {
      map.setCenter(target);
      syncArea("search");
      return;
    }
    searchOnIdleRef.current = true;
    map.panTo(target);
  };

  /** 내 위치로: 넓게 보고 있었으면 주변 수준까지 확대하고, 가리지 않는 칸 가운데에 둔다. */
  const moveToMyPosition = (current: MapHandle, position: MapPoint) => {
    const level = Math.min(current.map.getLevel(), NEARBY_LEVEL);
    const zooms = level !== current.map.getLevel();
    if (zooms) current.map.setLevel(level);
    moveCenter(current, shownCenter(current, position), !zooms);
  };

  const readEntry = useEffectEvent((): { entry: MapEntry; paddingBottom: number } => {
    const list = merchants ?? [];
    const { focus, savedView } = takeMapEntry();
    const paddingBottom = startPaddingBottom;

    if (focus?.kind === "merchant") {
      const merchant = list.find(({ id }) => id === focus.merchantId);
      if (merchant) return { entry: { kind: "focusMerchant", merchant }, paddingBottom };
    }
    if (focus?.kind === "merchants") {
      const points = list.filter(({ id }) => focus.merchantIds.includes(id));
      if (points.length > 0) return { entry: { kind: "focusMerchants", points }, paddingBottom };
    }
    if (savedView) return { entry: { kind: "restore", saved: savedView }, paddingBottom };

    const view = pickStartView({
      myLocation: fix?.position ?? null,
      selectedMerchantId: useSelectedMerchant.getState().merchant?.id ?? null,
      merchants: list,
    });
    return { entry: { kind: "start", view }, paddingBottom };
  });
  const handleDragStart = useEffectEvent(() => {
    searchOnIdleRef.current = false;
    setFollowing(false);
    onUserDragStart();
  });
  const handleMapClick = useEffectEvent(() => onMapClick());
  const handleSelect = useEffectEvent((merchantId: number) => {
    setFollowing(false);
    onSelectMerchant(merchantId);
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!hasMerchants || !container) return;

    let cancelled = false;
    let removeListeners: (() => void) | null = null;

    const createMap = async () => {
      try {
        const maps = await loadKakaoMaps(appKey);
        await useSelectedMerchant.persist.rehydrate();
        if (cancelled) return;

        const { entry, paddingBottom } = readEntry();
        const map = new maps.Map(container, {
          center: toLatLng(maps, SEOUL_CITY_HALL),
          level: CITY_HALL_LEVEL,
        });

        const syncArea = (mode: AreaSync) => {
          const area = toArea(map.getBounds());
          setAreas((previous) => {
            if (mode !== "idle")
              return { current: area, searched: area, isStart: mode === "start" };
            return previous && { ...previous, current: area };
          });
        };
        const handleIdle = () => {
          const searches = searchOnIdleRef.current;
          searchOnIdleRef.current = false;
          syncArea(searches ? "search" : "idle");
        };
        const handleDrag = () => handleDragStart();
        const handleClick = () => handleMapClick();
        maps.event.addListener(map, "idle", handleIdle);
        maps.event.addListener(map, "dragstart", handleDrag);
        maps.event.addListener(map, "click", handleClick);
        removeListeners = () => {
          maps.event.removeListener(map, "idle", handleIdle);
          maps.event.removeListener(map, "dragstart", handleDrag);
          maps.event.removeListener(map, "click", handleClick);
        };

        switch (entry.kind) {
          case "start": {
            applyStartView(maps, map, entry.view, paddingBottom);
            syncArea("start");
            setStartKind(entry.view.kind);
            break;
          }
          case "restore": {
            const { saved } = entry;
            centerAt(maps, map, saved.center, saved.level);
            setAreas({
              current: toArea(map.getBounds()),
              searched: saved.searched,
              isStart: saved.isStart,
            });
            setStartKind(saved.startKind);
            if (saved.selectedMerchantId !== null) handleSelect(saved.selectedMerchantId);
            break;
          }
          case "focusMerchant": {
            centerAt(maps, map, entry.merchant, NEARBY_LEVEL);
            syncArea("search");
            handleSelect(entry.merchant.id);
            break;
          }
          case "focusMerchants": {
            fitPoints(maps, map, entry.points, paddingBottom);
            syncArea("search");
            break;
          }
        }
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
      removeListeners?.();
      myLocationOverlayRef.current?.setMap(null);
      myLocationOverlayRef.current = null;
      searchOnIdleRef.current = false;
      container.replaceChildren();
    };
  }, [appKey, hasMerchants, retryKey]);

  useEffect(() => {
    if (!handle || !merchants) return;

    const { maps, map } = handle;
    const pins = pinsRef.current;
    const overlays = merchants.map((merchant) => {
      const element = createPinButton(merchant.name, () => handleSelect(merchant.id));
      const overlay = new maps.CustomOverlay({
        position: toLatLng(maps, merchant),
        content: element,
        yAnchor: 1,
        clickable: true,
      });
      pins.set(merchant.id, { overlay, element });
      return overlay;
    });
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
      pins.clear();
    };
  }, [handle, merchants]);

  useEffect(() => {
    if (!handle || !merchants) return;
    for (const [merchantId, { overlay, element }] of pinsRef.current) {
      const selected = merchantId === selectedMerchantId;
      element.setAttribute("data-selected", String(selected));
      overlay.setZIndex(selected ? SELECTED_PIN_Z_INDEX : 0);
    }
  }, [handle, merchants, selectedMerchantId]);

  // 업체 정보 · 검색에 다녀와도 보던 화면 그대로 보이게 기억해 둔다(이 탭 메모리만).
  useEffect(() => {
    if (!handle || !areas) return;
    const center = handle.map.getCenter();
    saveMapView({
      center: { latitude: center.getLat(), longitude: center.getLng() },
      level: handle.map.getLevel(),
      searched: areas.searched,
      isStart: areas.isStart,
      startKind,
      selectedMerchantId,
    });
  }, [handle, areas, startKind, selectedMerchantId]);

  const showFix = useEffectEvent((nextFix: LocationFix) => {
    if (!handle) return;

    const { maps, map, syncArea } = handle;
    const position = toLatLng(maps, nextFix.position);
    myPositionRef.current = nextFix.position;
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

    // 버튼으로 받은 위치는 따라가는 중일 때만 옮긴다(기다리는 사이 지도를 끌었으면 그대로).
    if (nextFix.source === "button") {
      if (followingRef.current) moveToMyPosition(handle, nextFix.position);
      return;
    }

    // 처음 들어와 자동으로 받은 위치는, 그사이 사용자가 지도를 옮겼으면 따라가지 않는다.
    const hasUserMoved =
      areas !== null && (!areas.isStart || !isSameArea(areas.current, areas.searched));
    if (hasUserMoved) return;

    map.setLevel(NEARBY_LEVEL);
    map.setCenter(shownCenter(handle, nextFix.position));
    syncArea("start");
    setStartKind("myLocation");
    setFollowing(true);
  });

  useEffect(() => {
    if (!fix || !handle) return;
    // 지도를 옮긴 뒤 범위를 읽어 목록 범위로 삼는다(지도 쪽 변화라 다음 그림 차례에 반영).
    const frame = window.requestAnimationFrame(() => showFix(fix));
    return () => window.cancelAnimationFrame(frame);
  }, [fix, handle]);

  // 따라가는 중에 시트 · 카드 높이가 바뀌면 내 위치를 새 칸 가운데로.
  const followViewport = useEffectEvent((shown: MapViewport) => {
    const position = myPositionRef.current;
    if (!handle || !followingRef.current || !position) return;
    moveCenter(handle, shownCenter(handle, position, shown), true);
  });

  useEffect(() => {
    followViewport({ top: viewport.top, bottom: viewport.bottom });
  }, [viewport.top, viewport.bottom]);

  const state = loadError?.retryKey === retryKey ? "error" : handle ? "ready" : "loading";

  return {
    containerRef,
    state,
    errorMessage: state === "error" ? (loadError?.message ?? null) : null,
    retry: () => setRetryKey((key) => key + 1),
    startKind,
    currentArea: areas?.current ?? null,
    searchedArea: areas?.searched ?? null,
    // 따라가는 동안 지도가 옮겨지는 것은 사용자가 옮긴 것이 아니다.
    isAreaChanged: !isFollowingMe && areas !== null && !isSameArea(areas.current, areas.searched),
    isAtStart: areas?.isStart ?? true,
    isFollowingMe,
    searchHere: () => handle?.syncArea("search"),
    /**
     * 내 위치 버튼: 따라가기를 켜고 마지막으로 받은 위치로 바로 옮긴다.
     * 위치를 아직 모르면 새로 받은 위치(`source: "button"`)가 오면 옮긴다.
     */
    followMe: (lastPosition: MapPoint | null) => {
      if (!handle) return;
      setFollowing(true);
      if (!lastPosition) return;
      myPositionRef.current = lastPosition;
      moveToMyPosition(handle, lastPosition);
    },
    /** 시트를 끄는 동안(`settled: false`) · 놓았을 때 그 높이로 내 위치를 따라간다. */
    followSheet: (bottom: number, settled: boolean) => {
      const position = myPositionRef.current;
      if (!handle || !followingRef.current || !position) return;
      const target = shownCenter(handle, position, { top: viewport.top, bottom });
      if (settled) moveCenter(handle, target, true);
      else handle.map.setCenter(target);
    },
    /** 그 점을 가운데로 옮기고 그 범위로 다시 찾는다. */
    focus: (point: MapPoint) => {
      if (!handle) return;
      setFollowing(false);
      centerAt(handle.maps, handle.map, point, NEARBY_LEVEL);
      handle.syncArea("search");
    },
    /** 한 번에 두 수준 넓혀 다시 찾는다. */
    zoomOutAndSearch: () => {
      if (!handle) return;
      setFollowing(false);
      handle.map.setLevel(Math.min(handle.map.getLevel() + ZOOM_OUT_STEP, MAX_LEVEL));
      handle.syncArea("search");
    },
  };
};

export { useMerchantMapView };
