import { distanceMeters } from "@/features/merchant/merchantMapArea";
import { toMerchantNamePattern } from "@/libs/merchant/merchantNamePattern";

import type { MapPoint } from "@/features/merchant/merchantMapArea";
import type { MapMerchant } from "@/libs/merchant/contracts/merchantMap";
import type { Merchant } from "@/libs/merchant/contracts/merchants";

interface MerchantSearchResult {
  merchant: Merchant;
  /** 지도에 있는 업체(고를 수 있고 좌표가 있음)면 그 정보, 아니면 `null` */
  mapMerchant: MapMerchant | null;
  /** 기준점에서 거리(m). 지도에 없거나 기준점이 없으면 `null` */
  distanceMeters: number | null;
}

/**
 * 검색 결과(이름 순)를 지도용 목록과 맞춰, 지도에 있는 업체를 기준점에서 가까운 순으로 앞에 두고
 * 나머지(지도에 없는 업체)는 원래 순서대로 뒤에 둔다. 기준점이 없으면 원래 순서 그대로.
 */
const rankSearchResults = (
  merchants: readonly Merchant[],
  mapMerchants: readonly MapMerchant[],
  origin: MapPoint | null,
): MerchantSearchResult[] => {
  const byId = new Map(mapMerchants.map((merchant) => [merchant.id, merchant]));
  const results = merchants.map((merchant) => {
    const mapMerchant = byId.get(merchant.id) ?? null;
    return {
      merchant,
      mapMerchant,
      distanceMeters: mapMerchant && origin ? distanceMeters(origin, mapMerchant) : null,
    };
  });
  if (!origin) return results;

  return results.toSorted((a, b) => {
    if (a.distanceMeters === null || b.distanceMeters === null) {
      return Number(a.distanceMeters === null) - Number(b.distanceMeters === null);
    }
    return a.distanceMeters - b.distanceMeters;
  });
};

/** 업체명을 검색어에 맞은 부분(`match`)과 그 앞뒤로 나눈 것. 맞은 곳이 없으면 `match` 가 빈 글자. */
interface HighlightedName {
  before: string;
  match: string;
  after: string;
}

/** 업체명에서 검색어(일부 · 초성 · 섞인 글자)에 맞은 첫 부분을 나눈다. 서버 검색과 같은 규칙. */
const highlightName = (name: string, keyword: string): HighlightedName => {
  const query = keyword.trim();
  const found = query ? new RegExp(toMerchantNamePattern(query), "iu").exec(name) : null;
  if (!found) return { before: name, match: "", after: "" };

  const end = found.index + found[0].length;
  return {
    before: name.slice(0, found.index),
    match: found[0],
    after: name.slice(end),
  };
};

export { highlightName, rankSearchResults };
export type { HighlightedName, MerchantSearchResult };
