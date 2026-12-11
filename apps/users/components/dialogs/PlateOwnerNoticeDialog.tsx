"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@makkigo/ui/components/ui/dialog";
import { TriangleAlertIcon } from "lucide-react";
import { useState } from "react";

interface PlateOwnerConsent {
  isSaving: boolean;
  errorMessage: string | null;
  onRespond: (agreed: boolean) => void;
}

interface PlateOwnerNoticeDialogProps {
  plateNumber: string | null;
  onClose: () => void;
  consent?: PlateOwnerConsent;
}

export default function PlateOwnerNoticeDialog({
  plateNumber,
  onClose,
  consent,
}: Readonly<PlateOwnerNoticeDialogProps>) {
  const [shownPlateNumber, setShownPlateNumber] = useState(plateNumber);

  if (plateNumber !== null && plateNumber !== shownPlateNumber) setShownPlateNumber(plateNumber);

  const keepOpen = (event: Event) => {
    if (consent) event.preventDefault();
  };

  return (
    <Dialog open={plateNumber !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={keepOpen}
        onInteractOutside={keepOpen}
        className="max-w-[min(22rem,calc(100%-2rem))] gap-0 rounded-2xl p-5 sm:max-w-sm"
      >
        <DialogTitle className="text-center text-lg font-bold text-(--base-color)">
          차량 번호 입력 안내
        </DialogTitle>
        <p className="mt-3 rounded-xl bg-muted py-3 text-center text-xl font-bold text-(--base-color) tabular-nums">
          {shownPlateNumber}
        </p>
        <DialogDescription className="mt-3 flex gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-[15px] leading-6 font-semibold break-keep text-(--base-color)">
          <TriangleAlertIcon
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-destructive"
          />
          <span>
            다른 사람의 차량 번호를 입력하거나 악의적으로 입력해서 생기는 문제는{" "}
            <strong className="font-bold text-destructive">입력한 본인에게 책임</strong>이 있어요.
          </span>
        </DialogDescription>
        {consent?.errorMessage && (
          <FieldError className="mt-3 text-center">{consent.errorMessage}</FieldError>
        )}
        <div className="mt-5 flex flex-col gap-2">
          {consent ? (
            <>
              <Button
                type="button"
                size="xl"
                className="w-full"
                disabled={consent.isSaving}
                onClick={() => consent.onRespond(true)}
              >
                동의해요
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xl"
                className="w-full text-(--tertiary-color)"
                disabled={consent.isSaving}
                onClick={() => consent.onRespond(false)}
              >
                동의하지 않아요
              </Button>
            </>
          ) : (
            <Button type="button" size="xl" className="w-full" onClick={onClose}>
              확인
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
