"use client";

import { Button, Field, FieldDescription, FieldError, FieldLabel, Input, cn } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@makkigo/ui/components/ui/select";
import { useState } from "react";

import { ADDABLE_PLATE_NUMBER_PATTERN, normalizePlateNumber } from "@/libs/valet/contracts/add-vehicle";

import type { AddVehicleInput } from "../apis/addVehicle";
import type { PlateInput } from "../hooks/usePlateInput";

const LABEL_CLASS = "gap-1 text-sm font-semibold text-(--base-color)";

interface AddVehicleFormProps {
  value: string;
  onValueChange: (value: string) => void;
  plateInput: Pick<PlateInput, "message" | "isPermissionDenied" | "openSettings">;
  merchants: { id: number; name: string }[];
  isAdding: boolean;
  errorMessage: string | null;
  onAdd: (input: AddVehicleInput) => void;
  onClose: () => void;
}

function AddVehicleForm({
  value,
  onValueChange,
  plateInput,
  merchants,
  isAdding,
  errorMessage,
  onAdd,
  onClose,
}: Readonly<AddVehicleFormProps>) {
  const [merchantId, setMerchantId] = useState(merchants.length === 1 ? String(merchants[0].id) : "");
  const plateNumber = normalizePlateNumber(value);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onAdd({ plateNumber, merchantId: merchantId ? Number(merchantId) : undefined });
      }}
    >
      <BottomSheetHeader title="차량 추가" description="직접 주차된 차량을 추가해요" />
      <Field data-invalid={errorMessage !== null} className="gap-2 px-5 pt-5">
        <FieldLabel htmlFor="add-vehicle-plate-number" className={LABEL_CLASS}>
          차량 번호
          <span aria-hidden className="text-destructive">
            *
          </span>
        </FieldLabel>
        <Input
          id="add-vehicle-plate-number"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder="62가 3214"
          autoComplete="off"
          required
          aria-invalid={errorMessage !== null}
          className="h-14 bg-white text-right text-2xl tabular-nums text-(--base-color) md:text-2xl"
        />
        {plateInput.message && (
          <FieldDescription className="flex items-center justify-between gap-2">
            {plateInput.message}
            {plateInput.isPermissionDenied && (
              <Button type="button" variant="outline" size="sm" onClick={plateInput.openSettings}>
                설정 열기
              </Button>
            )}
          </FieldDescription>
        )}
        {merchants.length > 1 && (
          <>
            <FieldLabel htmlFor="add-vehicle-merchant" className={cn(LABEL_CLASS, "mt-3")}>
              스토어
              <span aria-hidden className="text-destructive">
                *
              </span>
            </FieldLabel>
            <Select value={merchantId} onValueChange={setMerchantId}>
              <SelectTrigger id="add-vehicle-merchant">
                <SelectValue placeholder="스토어를 골라 주세요" />
              </SelectTrigger>
              <SelectContent>
                {merchants.map(({ id, name }) => (
                  <SelectItem key={id} value={String(id)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {errorMessage && <FieldError>{errorMessage}</FieldError>}
      </Field>
      <BottomSheetFooter className="flex-row pt-6">
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="flex-1 text-(--tertiary-color)"
          onClick={onClose}
        >
          닫기
        </Button>
        <Button
          type="submit"
          size="xl"
          className="flex-1"
          disabled={isAdding || !merchantId || !ADDABLE_PLATE_NUMBER_PATTERN.test(plateNumber)}
        >
          추가하기
        </Button>
      </BottomSheetFooter>
    </form>
  );
}

interface AddVehicleSheetProps extends AddVehicleFormProps {
  open: boolean;
}

export default function AddVehicleSheet({ open, ...form }: Readonly<AddVehicleSheetProps>) {
  return (
    <BottomSheet open={open} onClose={form.onClose}>
      <BottomSheetContent>
        <AddVehicleForm {...form} />
      </BottomSheetContent>
    </BottomSheet>
  );
}
