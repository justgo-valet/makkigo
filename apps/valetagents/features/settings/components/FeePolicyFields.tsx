"use client";

import { FieldError, Input } from "@makkigo/ui";

import type { FeePolicyField, FeePolicyFieldsState } from "../hooks/useFeePolicyFields";

const FIELDS: { name: FeePolicyField; label: string; unit: string }[] = [
  { name: "baseHours", label: "기본 시간", unit: "시간" },
  { name: "baseFee", label: "기본요금", unit: "원" },
  { name: "extraUnitMinutes", label: "추가 시간 단위", unit: "분" },
  { name: "extraUnitFee", label: "추가요금", unit: "원" },
];

interface FeePolicyFieldsProps {
  fields: FeePolicyFieldsState;
  disabled?: boolean;
}

export default function FeePolicyFields({ fields, disabled }: Readonly<FeePolicyFieldsProps>) {
  return (
    <>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {FIELDS.map(({ name, label, unit }) => (
          <label key={name} className="flex flex-col text-sm text-(--tertiary-color)">
            {label}
            <span className="relative mt-1">
              <Input
                inputMode="numeric"
                autoComplete="off"
                value={fields.values[name]}
                disabled={disabled}
                onChange={(event) => fields.change(name, event.target.value)}
                className="h-12 bg-white pr-12 text-right text-base text-(--base-color) tabular-nums md:text-base"
              />
              <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
                {unit}
              </span>
            </span>
          </label>
        ))}
      </div>
      {fields.filled && !fields.policy && (
        <FieldError className="mt-2">
          기본 시간은 1~24시간, 추가 시간 단위는 1~180분, 요금은 0~1,000,000원으로 입력해 주세요.
        </FieldError>
      )}
    </>
  );
}
