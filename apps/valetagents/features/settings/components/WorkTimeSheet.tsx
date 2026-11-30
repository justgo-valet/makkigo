"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import WorkTimeFields from "./WorkTimeFields";

import type { useWorkTimeSetting } from "../hooks/useWorkSettings";

export default function WorkTimeSheet({ form }: Readonly<{ form: ReturnType<typeof useWorkTimeSetting> }>) {
  return (
    <BottomSheet open={form.isOpen} onClose={form.close}>
      <BottomSheetContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.save();
          }}
        >
          <BottomSheetHeader title="근무 시간 변경" description="출근 · 퇴근 시간에 알림이 자동으로 켜지고 꺼져요" />
          <div className="px-5 pt-2">
            <WorkTimeFields start={form.workTime.start} end={form.workTime.end} onChange={form.change} />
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
