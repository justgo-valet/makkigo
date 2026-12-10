"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import { useState } from "react";

import PolicyPanel from "@/features/consent/components/PolicyPanel";
import { partnerLocationBasedService } from "@/features/consent/documents/partnerLocationBasedService";
import { REGISTER_RADIUS_METERS } from "@/libs/merchant/contracts/merchants";

import type { RegisterLocationState } from "../hooks/useRegisterLocation";

const DOCUMENT_TITLE = "위치기반서비스 이용약관";

export default function RegisterLocationSheet({ location }: Readonly<{ location: RegisterLocationState }>) {
  const [isDocumentOpen, setIsDocumentOpen] = useState(false);

  return (
    <BottomSheet open={location.consentOpen} onClose={location.closeConsent}>
      <BottomSheetContent>
        <BottomSheetHeader
          title={
            <>
              스토어 근처에 있는지
              <br />
              위치로 확인할게요
            </>
          }
          description={`스토어에서 ${REGISTER_RADIUS_METERS}m 안에서만 등록할 수 있어요. 현재 위치는 거리 확인에만 쓰고 저장하지 않아요.`}
        />
        <div className="px-5 pt-3">
          <Button
            type="button"
            variant="link"
            className="h-auto px-0 text-sm text-(--tertiary-color) underline"
            onClick={() => setIsDocumentOpen(true)}
          >
            {DOCUMENT_TITLE} 보기
          </Button>
        </div>
        {isDocumentOpen && (
          <PolicyPanel
            title={DOCUMENT_TITLE}
            content={partnerLocationBasedService}
            onClose={() => setIsDocumentOpen(false)}
          />
        )}
        <BottomSheetFooter>
          <FieldError>{location.consentErrorMessage}</FieldError>
          <Button type="button" size="xl" className="w-full" disabled={location.isAgreeing} onClick={location.agree}>
            {location.isAgreeing ? "저장하는 중…" : "동의하고 위치 확인하기"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full text-(--tertiary-color)"
            disabled={location.isAgreeing}
            onClick={location.closeConsent}
          >
            취소
          </Button>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  );
}
