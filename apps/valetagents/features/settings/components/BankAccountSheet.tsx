"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import BankAccountFields from "./BankAccountFields";

import type { useBankAccountSetting } from "../hooks/useWorkSettings";

export default function BankAccountSheet({ form }: Readonly<{ form: ReturnType<typeof useBankAccountSetting> }>) {
  return (
    <BottomSheet open={form.isOpen} onClose={form.close}>
      <BottomSheetContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.save();
          }}
        >
          <BottomSheetHeader title="입금 계좌 변경" description="내가 주차한 차의 고객에게 보이는 계좌예요" />
          <div className="px-5 pt-2">
            <BankAccountFields values={form.fields.values} onChange={form.fields.change} disabled={form.isSaving} />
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
