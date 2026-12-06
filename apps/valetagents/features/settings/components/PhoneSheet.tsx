"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
} from "@makkigo/ui/components/ui/bottom-sheet";
import { SheetDescription, SheetHeader, SheetTitle } from "@makkigo/ui/components/ui/sheet";

import { INPUT_CLASS } from "@/components/fieldStyles";

import type { useStaffPhone } from "../hooks/useStaffPhone";

export default function PhoneSheet({ form }: Readonly<{ form: ReturnType<typeof useStaffPhone> }>) {
  return (
    <BottomSheet open={form.isOpen} onClose={form.close}>
      <BottomSheetContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.save();
          }}
        >
          <SheetHeader className="gap-1 px-5 pt-4">
            <SheetTitle className="text-lg font-bold text-(--base-color)">
              {form.hasPhone ? "휴대폰 번호 변경" : "휴대폰 번호 등록"}
            </SheetTitle>
            <SheetDescription className="text-sm break-keep text-(--tertiary-color)">
              행운 스크래치에 당첨되면 운영팀이 이 번호로 연락드려요. 번호는 따로 인증하지 않으니 정확히 입력해 주세요.
            </SheetDescription>
          </SheetHeader>
          <div className="px-5 pt-2">
            <input
              type="tel"
              inputMode="numeric"
              aria-label="휴대폰 번호"
              autoComplete="tel"
              placeholder="010-0000-0000"
              maxLength={13}
              value={form.phone}
              disabled={form.isSaving}
              className={INPUT_CLASS}
              onChange={(event) => form.change(event.target.value)}
            />
            {form.errorMessage && <FieldError className="mt-2">{form.errorMessage}</FieldError>}
          </div>
          <BottomSheetFooter>
            <Button type="submit" size="xl" className="w-full" disabled={!form.canSave}>
              {form.isSaving ? "저장하는 중…" : "저장"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="w-full text-(--tertiary-color)"
              onClick={form.close}
            >
              취소
            </Button>
          </BottomSheetFooter>
        </form>
      </BottomSheetContent>
    </BottomSheet>
  );
}
