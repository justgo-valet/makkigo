"use client";

import { useRef } from "react";

import { Input } from "@makkigo/ui";

import BankSelectField from "./BankSelectField";

import type { BankAccountFieldChanges, BankAccountFieldValues } from "../hooks/useBankAccountFields";

const TEXT_INPUT_CLASS = "mt-2 h-12 bg-white text-base text-(--base-color) md:text-base";

interface BankAccountFieldsProps {
  values: BankAccountFieldValues;
  onChange: BankAccountFieldChanges;
  disabled?: boolean;
}

export default function BankAccountFields({ values, onChange, disabled }: Readonly<BankAccountFieldsProps>) {
  const accountNumberRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <BankSelectField
        value={values.bankName}
        onChange={onChange.bankName}
        disabled={disabled}
        onSelected={() => setTimeout(() => accountNumberRef.current?.focus(), 150)}
      />
      <Input
        ref={accountNumberRef}
        aria-label="계좌번호"
        placeholder="계좌번호"
        inputMode="numeric"
        autoComplete="off"
        value={values.accountNumber}
        disabled={disabled}
        onChange={(event) => onChange.accountNumber(event.target.value)}
        className={TEXT_INPUT_CLASS}
      />
      <Input
        aria-label="예금주"
        placeholder="예금주"
        autoComplete="off"
        maxLength={30}
        value={values.accountHolder}
        disabled={disabled}
        onChange={(event) => onChange.accountHolder(event.target.value)}
        className={TEXT_INPUT_CLASS}
      />
    </>
  );
}
