"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";

import { BottomSheet, BottomSheetContent, BottomSheetHeader } from "@makkigo/ui/components/ui/bottom-sheet";

import BankBadge from "./BankBadge";
import { BANKS, findBank } from "../banks";

interface BankSelectFieldProps {
  value: string;
  onChange: (bankName: string) => void;
  disabled?: boolean;
  /** 은행을 고른 직후 (다음 입력칸으로 넘겨 주는 용도) */
  onSelected?: () => void;
}

export default function BankSelectField({
  value,
  onChange,
  disabled,
  onSelected,
}: Readonly<BankSelectFieldProps>) {
  const [open, setOpen] = useState(false);
  const selected = findBank(value);

  return (
    <>
      <button
        type="button"
        aria-label="은행 선택"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="mt-2 flex h-12 w-full items-center justify-between rounded-md border border-input bg-white px-3 text-base disabled:opacity-50"
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected && <BankBadge bank={selected} />}
          <span className={value ? "truncate text-(--base-color)" : "text-muted-foreground"}>
            {value || "은행 선택"}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-(--tertiary-color)" />
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)}>
        <BottomSheetContent className="max-h-[80dvh]">
          <BottomSheetHeader title="은행 선택" description="입금받을 은행을 눌러 주세요" />
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
            <ul className="grid grid-cols-3 gap-2">
              {BANKS.map((bank) => (
                <li key={bank.name}>
                  <button
                    type="button"
                    aria-pressed={bank.name === value}
                    onClick={() => {
                      onChange(bank.name);
                      setOpen(false);
                      onSelected?.();
                    }}
                    className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-white px-1 text-sm font-medium break-keep text-(--base-color) aria-pressed:border-(--base-color) aria-pressed:bg-muted"
                  >
                    <span className="relative">
                      <BankBadge bank={bank} />
                      {bank.name === value && (
                        <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-(--base-color) text-white">
                          <Check aria-hidden="true" className="size-3" />
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 text-center leading-tight">{bank.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </BottomSheetContent>
      </BottomSheet>
    </>
  );
}
