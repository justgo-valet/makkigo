"use client";

import { FieldError, TimePickerSheet } from "@makkigo/ui";
import { useState } from "react";

import { isOvernightWorkTime } from "@/libs/staff/workTime";

const TIME_PICKER_COPY = {
  start: { title: "출근 시간", description: "출근 시간에 자동으로 마끼고 알림을 받을 수 있어요" },
  end: { title: "퇴근 시간", description: "퇴근 시간에 자동으로 마끼고 알림이 꺼져요" },
} as const;

type WorkTimeField = keyof typeof TIME_PICKER_COPY;

interface WorkTimeFieldsProps {
  start: string | null;
  end: string | null;
  onChange: (field: WorkTimeField, value: string) => void;
}

const formatTimeField = (value: string | null) => value?.replace(":", " : ") ?? "";

export default function WorkTimeFields({ start, end, onChange }: Readonly<WorkTimeFieldsProps>) {
  const [editingField, setEditingField] = useState<WorkTimeField | null>(null);
  const pickerCopy = TIME_PICKER_COPY[editingField ?? "start"];

  return (
    <>
      <div className="mt-3 flex items-center justify-between gap-3">
        <TimeField label="출근 시간" value={start} onClick={() => setEditingField("start")} />
        <span aria-hidden className="text-2xl font-medium text-(--base-color)">~</span>
        <TimeField label="퇴근 시간" value={end} onClick={() => setEditingField("end")} />
      </div>
      {start && start === end && <FieldError className="mt-2">출근과 퇴근 시간은 달라야 합니다.</FieldError>}
      {start && end && isOvernightWorkTime(start, end) && (
        <p className="mt-2 text-xs text-(--tertiary-color)">퇴근은 다음 날이에요.</p>
      )}
      <TimePickerSheet
        open={editingField !== null}
        onOpenChange={(open) => {
          if (!open) setEditingField(null);
        }}
        value={editingField === "end" ? end : start}
        onConfirm={(value) => {
          if (editingField) onChange(editingField, value);
          setEditingField(null);
        }}
        title={pickerCopy.title}
        description={pickerCopy.description}
      />
    </>
  );
}

function TimeField({
  label,
  value,
  onClick,
}: Readonly<{ label: string; value: string | null; onClick: () => void }>) {
  return (
    <button
      type="button"
      aria-label={`${label} ${value ?? "선택"}`}
      className="h-14 w-full max-w-36 min-w-0 rounded-md border border-input bg-white text-2xl leading-none text-(--base-color) tabular-nums shadow-xs outline-none focus-visible:border-primary"
      onClick={onClick}
    >
      {formatTimeField(value)}
    </button>
  );
}

export type { WorkTimeField };
