/** 업체 찾기 지도 아래 목록 시트의 세 높이(접힘 · 중간 · 펼침)와 놓았을 때 머물 높이. */

type SheetSnap = "collapsed" | "middle" | "expanded";

type SheetHeights = Record<SheetSnap, number>;

const SHEET_SNAPS: readonly SheetSnap[] = ["collapsed", "middle", "expanded"];
/** 접힘에서 보이는 손잡이 · 제목 · 안내 한 줄 높이(px, 아래 안전 영역 제외). */
const COLLAPSED_CONTENT_HEIGHT = 120;
/** 중간은 화면의 절반쯤. 접힘보다 이만큼은 높게. */
const MIDDLE_RATIO = 0.5;
const MIN_MIDDLE_GAP = 120;
/** 손을 뗄 때 속도(px/ms)를 이 시간(ms)만큼 더 간다고 보고 가까운 높이를 고른다. */
const VELOCITY_PROJECTION_MS = 180;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * @param containerHeight 지도 화면 전체 높이
 * @param expandedTop 펼쳤을 때 시트 윗변 위치(검색칸 아래)
 * @param bottomInset 아래 안전 영역(홈 인디케이터) 높이
 */
const sheetHeights = ({
  containerHeight,
  expandedTop,
  bottomInset,
}: {
  containerHeight: number;
  expandedTop: number;
  bottomInset: number;
}): SheetHeights => {
  const collapsed = COLLAPSED_CONTENT_HEIGHT + bottomInset;
  const expanded = Math.max(containerHeight - expandedTop, collapsed);
  const middle = clamp(
    Math.round(containerHeight * MIDDLE_RATIO),
    Math.min(collapsed + MIN_MIDDLE_GAP, expanded),
    expanded,
  );
  return { collapsed, middle, expanded };
};

/** 끌던 높이 · 속도(위로 +)로 머물 높이를 고른다. 빠르게 튕기면 한 칸 더 간다. */
const settleSnap = (heights: SheetHeights, height: number, velocity: number): SheetSnap => {
  const projected = height + velocity * VELOCITY_PROJECTION_MS;
  return SHEET_SNAPS.reduce((best, snap) =>
    Math.abs(heights[snap] - projected) < Math.abs(heights[best] - projected) ? snap : best,
  );
};

/** 손잡이를 눌렀을 때: 접힘 → 중간 → 펼침 → 중간. */
const nextSnapOnTap = (snap: SheetSnap): SheetSnap => (snap === "middle" ? "expanded" : "middle");

const clampSheetHeight = (heights: SheetHeights, height: number) =>
  clamp(height, heights.collapsed, heights.expanded);

export { clampSheetHeight, nextSnapOnTap, settleSnap, sheetHeights };
export type { SheetHeights, SheetSnap };
