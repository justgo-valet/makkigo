/**
 * 지도 화면에서 내 위치를 쓸지.
 *
 * 위치기반서비스 이용약관(2026-12-06 시행)에 "주변 발렛 업체 찾기"를 넣고 켰다(→ docs/legal/README.md#위치정보).
 * 그 전 약관에만 동의한 회원은 "내 위치 켜기"에서 다시 동의받는다(`NEARBY_MERCHANTS_LOCATION_TERMS_VERSION`).
 * 끄면 내 위치 버튼 · 위치 동의 시트가 없고, 마지막에 고른 업체 → 업체 전부 → 서울 시청 순으로 시작한다.
 */
const MERCHANT_MAP_USES_LOCATION = true;

export { MERCHANT_MAP_USES_LOCATION };
