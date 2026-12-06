/**
 * 지도 화면에서 내 위치를 쓸지.
 *
 * 위치기반서비스 이용약관의 이용 목적에 "주변 발렛 업체 찾기"를 넣기 전까지는 끈다(→ docs/legal/README.md#위치정보).
 * 끄면 내 위치 버튼 · 위치 동의 시트가 없고, 마지막에 고른 업체 → 업체 전부 → 서울 시청 순으로 시작한다.
 * 약관 본문을 고치는 PR 에서 같이 켠다.
 */
const MERCHANT_MAP_USES_LOCATION = false;

export { MERCHANT_MAP_USES_LOCATION };
