/** 지도 화면의 위치 계산. 모두 기기 안에서만 하고 서버로 보내지 않는다. */

interface MapPoint {
  latitude: number;
  longitude: number;
}

/** 지도에 보이는 직사각형 범위(남서 · 북동 모서리). */
interface MapArea {
  south: number;
  west: number;
  north: number;
  east: number;
}

type StartView =
  | { kind: "myLocation"; center: MapPoint }
  | { kind: "selectedMerchant"; center: MapPoint }
  | { kind: "allMerchants"; points: MapPoint[] }
  | { kind: "cityHall"; center: MapPoint };

const SEOUL_CITY_HALL: MapPoint = { latitude: 37.5666, longitude: 126.9784 };
const EARTH_RADIUS_METERS = 6_371_000;
/** 지도 범위를 같다고 볼 오차(도). 약 1m. */
const AREA_EPSILON = 0.00001;

/**
 * 처음 보여줄 곳: 내 위치 → 마지막에 고른 업체(지도에 있는 업체일 때) → 업체 전부가 보이게 → 서울 시청.
 */
const pickStartView = ({
  myLocation,
  selectedMerchantId,
  merchants,
}: {
  myLocation: MapPoint | null;
  selectedMerchantId: number | null;
  merchants: readonly (MapPoint & { id: number })[];
}): StartView => {
  if (myLocation) return { kind: "myLocation", center: myLocation };

  const selected = merchants.find(({ id }) => id === selectedMerchantId);
  if (selected) {
    return {
      kind: "selectedMerchant",
      center: { latitude: selected.latitude, longitude: selected.longitude },
    };
  }

  if (merchants.length > 0) {
    return {
      kind: "allMerchants",
      points: merchants.map(({ latitude, longitude }) => ({ latitude, longitude })),
    };
  }

  return { kind: "cityHall", center: SEOUL_CITY_HALL };
};

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** 두 점 사이 직선거리(m, 하버사인). */
const distanceMeters = (from: MapPoint, to: MapPoint) => {
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
};

const isInArea = (area: MapArea, { latitude, longitude }: MapPoint) =>
  latitude >= area.south &&
  latitude <= area.north &&
  longitude >= area.west &&
  longitude <= area.east;

const areaCenter = (area: MapArea): MapPoint => ({
  latitude: (area.south + area.north) / 2,
  longitude: (area.west + area.east) / 2,
});

const isSameArea = (a: MapArea, b: MapArea) =>
  Math.abs(a.south - b.south) < AREA_EPSILON &&
  Math.abs(a.west - b.west) < AREA_EPSILON &&
  Math.abs(a.north - b.north) < AREA_EPSILON &&
  Math.abs(a.east - b.east) < AREA_EPSILON;

/** 범위 안 업체를 `origin` 에서 가까운 순(같으면 id 순)으로. */
const merchantsInArea = <T extends MapPoint & { id: number }>(
  merchants: readonly T[],
  area: MapArea,
  origin: MapPoint,
) =>
  merchants
    .filter((merchant) => isInArea(area, merchant))
    .map((merchant) => ({ merchant, distanceMeters: distanceMeters(origin, merchant) }))
    .toSorted((a, b) => a.distanceMeters - b.distanceMeters || a.merchant.id - b.merchant.id);

export {
  areaCenter,
  distanceMeters,
  isInArea,
  isSameArea,
  merchantsInArea,
  pickStartView,
  SEOUL_CITY_HALL,
};
export type { MapArea, MapPoint, StartView };
