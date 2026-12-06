"use client";

import { Button } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import { useEffect, useState } from "react";

import { exitApp, onAppBack, onAppExitConfirm } from "@/features/auth/appBridge";

const OPEN_LAYER_SELECTOR = [
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
].join(", ");

/**
 * 시트 · 대화상자가 열려 있으면 맨 위의 것만 닫는다(Radix 는 Esc 를 맨 위 층에만 준다).
 * 약관 동의처럼 닫을 수 없는 시트는 그대로 두고 뒤로 가기도 막는다.
 */
const closeTopLayer = () => {
  if (!document.querySelector(OPEN_LAYER_SELECTOR)) return false;

  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );
  return true;
};

/**
 * 앱 안에서 안드로이드 뒤로 가기.
 * - 시트가 열려 있으면 시트만 닫는다. 페이지 이동 · 종료 확인은 다음 뒤로 가기에서.
 * - 앱이 종료를 물을 때 앱의 시트 대신 디자인 시스템 시트로 묻는다.
 */
export default function AppBackHandler() {
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);

  useEffect(() => onAppBack(closeTopLayer, { first: true }), []);
  useEffect(() => onAppExitConfirm(() => setIsExitConfirmOpen(true)), []);

  const close = () => setIsExitConfirmOpen(false);

  return (
    <BottomSheet open={isExitConfirmOpen} onClose={close}>
      <BottomSheetContent>
        <BottomSheetHeader title="앱을 종료하시겠습니까?" />
        <BottomSheetFooter>
          <Button
            type="button"
            size="xl"
            className="w-full"
            onClick={() => {
              close();
              exitApp();
            }}
          >
            종료하기
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full text-(--tertiary-color)"
            onClick={close}
          >
            취소
          </Button>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  );
}
