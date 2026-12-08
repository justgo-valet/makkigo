"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import { useState } from "react";

import ConsentPanel from "@/features/consent/components/ConsentPanel";
import locationBasedService from "@/features/consent/documents/locationBasedService";

import type { ReactNode } from "react";

const DOCUMENT_TITLE = "위치기반서비스 이용약관";

/** `arrival`: 도착 알림 보내기 전(예상 도착 시각). `map`: 업체 찾기 지도에서 내 위치 켜기. */
type LocationConsentVariant = "arrival" | "map";

const COPY: Record<
  LocationConsentVariant,
  { title: ReactNode; description: string; agree: string; agreeing: string; decline: string }
> = {
  arrival: {
    title: (
      <>
        현재 위치로
        <br />
        도착 예정 시간을 알려드릴까요?
      </>
    ),
    description:
      "지금 위치에서 스토어까지 걸리는 시간을 계산해 발렛 요원님께 알려요. 위치는 계산에만 쓰고 저장하지 않아요.",
    agree: "동의하고 보내기",
    agreeing: "보내는 중…",
    decline: "동의 안 하고 보내기",
  },
  map: {
    title: (
      <>
        내 위치 주변
        <br />
        발렛 스토어를 보여드릴까요?
      </>
    ),
    description:
      "지금 위치를 지도에 띄워 가까운 스토어부터 보여드려요. 위치는 이 휴대폰 화면에서만 쓰고 서버로 보내거나 저장하지 않아요.",
    agree: "동의하고 내 위치 보기",
    agreeing: "켜는 중…",
    decline: "위치 없이 볼게요",
  },
};

interface LocationConsentSheetProps {
  variant?: LocationConsentVariant;
  open: boolean;
  isSending: boolean;
  errorMessage: string | null;
  onAgreeAndSend: () => void;
  onSendWithoutLocation: () => void;
  onClose: () => void;
}

export default function LocationConsentSheet({
  variant = "arrival",
  open,
  isSending,
  errorMessage,
  onAgreeAndSend,
  onSendWithoutLocation,
  onClose,
}: Readonly<LocationConsentSheetProps>) {
  const [isDocumentOpen, setIsDocumentOpen] = useState(false);
  const copy = COPY[variant];

  return (
    <BottomSheet open={open} onClose={onClose}>
      <BottomSheetContent>
        <BottomSheetHeader title={copy.title} description={copy.description} />
        <div className="px-5 pt-3">
          <Button
            type="button"
            variant="link"
            className="h-auto px-0 text-sm text-(--tertiary-color) underline"
            aria-expanded={isDocumentOpen}
            aria-controls="location-consent-document"
            onClick={() => setIsDocumentOpen(true)}
          >
            {DOCUMENT_TITLE} 보기
          </Button>
        </div>
        {isDocumentOpen && (
          <ConsentPanel
            id="location-consent-document"
            title={DOCUMENT_TITLE}
            content={locationBasedService}
            onAgree={onAgreeAndSend}
            onClose={() => setIsDocumentOpen(false)}
          />
        )}
        <BottomSheetFooter>
          <FieldError>{errorMessage}</FieldError>
          <Button
            type="button"
            size="xl"
            className="w-full"
            disabled={isSending}
            onClick={onAgreeAndSend}
          >
            {isSending ? copy.agreeing : copy.agree}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full text-(--tertiary-color)"
            disabled={isSending}
            onClick={onSendWithoutLocation}
          >
            {copy.decline}
          </Button>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  );
}
