"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import FeePolicyFields from "./FeePolicyFields";

import type { useFeePolicySetting } from "../hooks/useWorkSettings";

export default function FeePolicySheet({ form }: Readonly<{ form: ReturnType<typeof useFeePolicySetting> }>) {
  return (
    <BottomSheet open={form.isOpen} onClose={form.close}>
      <BottomSheetContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.save();
          }}
        >
          <BottomSheetHeader title="발렛 요금 변경" description="내가 주차한 차는 이 요금으로 계산돼요" />
          <div className="px-5 pt-2">
            <FeePolicyFields fields={form.fields} disabled={form.isSaving} />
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
