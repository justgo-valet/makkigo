"use client";

import { useState } from "react";

import { feePolicySchema } from "@/libs/staff/contracts/settings";

import type { FeePolicy } from "@/libs/staff/contracts/settings";

type FeePolicyField = "baseHours" | "baseFee" | "extraUnitMinutes" | "extraUnitFee";

const toValues = (policy: FeePolicy | null): Record<FeePolicyField, string> => ({
  baseHours: policy ? String(policy.baseMinutes / 60) : "",
  baseFee: policy ? String(policy.baseFee) : "",
  extraUnitMinutes: policy ? String(policy.extraUnitMinutes) : "",
  extraUnitFee: policy ? String(policy.extraUnitFee) : "",
});

const toNumber = (value: string) => (value === "" ? Number.NaN : Number(value));

const useFeePolicyFields = (initial: FeePolicy | null) => {
  const [values, setValues] = useState(() => toValues(initial));
  const filled = Object.values(values).every((value) => value !== "");
  const parsed = feePolicySchema.safeParse({
    baseMinutes: toNumber(values.baseHours) * 60,
    baseFee: toNumber(values.baseFee),
    extraUnitMinutes: toNumber(values.extraUnitMinutes),
    extraUnitFee: toNumber(values.extraUnitFee),
  });

  return {
    values,
    filled,
    policy: parsed.success ? parsed.data : null,
    reset: () => setValues(toValues(initial)),
    change: (field: FeePolicyField, value: string) =>
      setValues((current) => ({ ...current, [field]: value.replace(/\D/g, "").slice(0, 7) })),
  };
};

type FeePolicyFieldsState = ReturnType<typeof useFeePolicyFields>;

export { useFeePolicyFields };
export type { FeePolicyField, FeePolicyFieldsState };
