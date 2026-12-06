"use client";

import { useEffect, useRef, useState } from "react";

import {
  clampSheetHeight,
  nextSnapOnTap,
  settleSnap,
  sheetHeights,
} from "@/features/merchant/merchantSheet";

import type { SheetHeights, SheetSnap } from "@/features/merchant/merchantSheet";
import type { PointerEvent as ReactPointerEvent } from "react";

/** 이만큼(px) 움직여야 끌기로 본다. 그보다 적으면 누르기. */
const DRAG_START_PX = 4;
/** 펼쳤을 때 검색칸과 시트 사이 간격(px) */
const EXPANDED_GAP = 12;

const translateFor = (heights: SheetHeights, height: number) =>
  `translate3d(0, ${heights.expanded - height}px, 0)`;

/**
 * 지도 아래 목록 시트. 화면 · 검색칸 · 아래 안전 영역을 재서 세 높이를 정하고,
 * 머리(손잡이 · 제목)를 끌거나 눌러 높이를 바꾼다. 지도를 가리는 모달이 아니라 지도와 같이 쓴다.
 */
const useMerchantSheet = () => {
  const screenRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
  const insetProbeRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const [heights, setHeights] = useState<SheetHeights | null>(null);
  const [snap, setSnap] = useState<SheetSnap>("middle");

  useEffect(() => {
    const screen = screenRef.current;
    const searchBar = searchBarRef.current;
    const insetProbe = insetProbeRef.current;
    if (!screen || !searchBar || !insetProbe) return;

    const observer = new ResizeObserver(() => {
      setHeights(
        sheetHeights({
          containerHeight: screen.clientHeight,
          expandedTop:
            searchBar.getBoundingClientRect().bottom -
            screen.getBoundingClientRect().top +
            EXPANDED_GAP,
          bottomInset: insetProbe.offsetHeight,
        }),
      );
    });
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);

  const startDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    if (!heights || !sheet || (event.pointerType === "mouse" && event.button !== 0)) return;

    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    const startY = event.clientY;
    const startHeight = heights[snap];
    let lastY = startY;
    let lastTime = event.timeStamp;
    let velocity = 0;
    let dragging = false;

    const handleMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const dy = moveEvent.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < DRAG_START_PX) return;
        dragging = true;
        sheet.style.transition = "none";
      }
      const elapsed = moveEvent.timeStamp - lastTime;
      if (elapsed > 0) velocity = (lastY - moveEvent.clientY) / elapsed;
      lastY = moveEvent.clientY;
      lastTime = moveEvent.timeStamp;
      sheet.style.transform = translateFor(heights, clampSheetHeight(heights, startHeight - dy));
    };

    const handleEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      handle.removeEventListener("pointermove", handleMove);
      handle.removeEventListener("pointerup", handleEnd);
      handle.removeEventListener("pointercancel", handleEnd);
      if (!dragging) {
        if (endEvent.type === "pointerup") setSnap(nextSnapOnTap(snap));
        return;
      }

      const next = settleSnap(
        heights,
        clampSheetHeight(heights, startHeight - (lastY - startY)),
        velocity,
      );
      // React 가 같은 값이면 transform 을 다시 쓰지 않으므로, 머물 위치를 직접 맞춰 둔다.
      sheet.style.transition = "";
      sheet.style.transform = translateFor(heights, heights[next]);
      setSnap(next);
    };

    // 머리 밖으로 손가락 · 마우스가 나가도 계속 받는다.
    handle.setPointerCapture(pointerId);
    handle.addEventListener("pointermove", handleMove);
    handle.addEventListener("pointerup", handleEnd);
    handle.addEventListener("pointercancel", handleEnd);
  };

  return {
    screenRef,
    searchBarRef,
    insetProbeRef,
    sheetRef,
    heights,
    snap,
    setSnap,
    startDrag,
    style: heights
      ? { height: heights.expanded, transform: translateFor(heights, heights[snap]) }
      : undefined,
  };
};

export { useMerchantSheet };
