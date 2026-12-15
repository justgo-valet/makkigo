"use client";

import { Button, cn } from "@makkigo/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@makkigo/ui/components/ui/dialog";
import { LoaderCircleIcon, MicIcon } from "lucide-react";
import { useRef, useState } from "react";

import { useCloseOnAppBack } from "@/features/auth/hooks/useCloseOnAppBack";

interface SpeechInputDialogProps {
  isReady: boolean;
  heardText: string;
  onFinish: () => void;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export default function SpeechInputDialog({
  isReady,
  heardText,
  onFinish,
  onClose,
  onRestoreFocus,
}: Readonly<SpeechInputDialogProps>) {
  const [isFinishing, setIsFinishing] = useState(false);
  const wasCancelledRef = useRef(false);
  const cancel = () => {
    wasCancelledRef.current = true;
    onClose();
  };
  useCloseOnAppBack(true, cancel);

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && cancel()}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (wasCancelledRef.current) onRestoreFocus();
        }}
        className="max-w-[min(22rem,calc(100%-2rem))] gap-0 rounded-2xl border-0 p-6 sm:max-w-sm"
      >
        <DialogTitle className="text-center text-lg font-bold break-keep text-(--base-color)">
          차량 번호 뒷 네 자리를 말해 주세요
        </DialogTitle>
        <DialogDescription className="mt-3 text-center text-sm break-keep text-(--tertiary-color)">
          예: 삼이일사
          <br />
          말을 마치면 차량 번호를 확인할 수 있어요
        </DialogDescription>
        <div
          aria-hidden="true"
          className={cn(
            "mx-auto mt-6 flex size-20 items-center justify-center rounded-full bg-primary/10 text-primary",
            isReady && !isFinishing && "animate-pulse motion-reduce:animate-none",
          )}
        >
          {isFinishing || !isReady ? (
            <LoaderCircleIcon className="size-8 animate-spin motion-reduce:animate-none" />
          ) : (
            <MicIcon className="size-8" />
          )}
        </div>
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="mt-5 max-h-32 min-h-16 overflow-y-auto text-center text-lg font-semibold break-words text-(--base-color)"
        >
          {isFinishing
            ? "인식한 내용을 확인하고 있어요"
            : !isReady
              ? "마이크를 준비하고 있어요"
              : heardText || "듣고 있어요…"}
        </p>
        <div className="mt-6 flex gap-2">
          <Button type="button" variant="outline" size="xl" className="flex-1" onClick={cancel}>
            취소
          </Button>
          <Button
            type="button"
            size="xl"
            className="flex-1"
            disabled={!isReady || isFinishing}
            onClick={() => {
              setIsFinishing(true);
              onFinish();
            }}
          >
            입력 완료
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
