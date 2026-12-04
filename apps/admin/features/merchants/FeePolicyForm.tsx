"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { Button, Field, FieldError, FieldGroup, FieldLabel, Input } from "@makkigo/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiClient } from "@/libs/common/apiClient";
import { feePolicySchema } from "@/libs/merchant/contracts";

import type { FeePolicy } from "@/libs/merchant/contracts";

type Values = Record<"baseHours" | "baseFee" | "extraUnitMinutes" | "extraUnitFee", string>;

const FIELDS: { name: keyof Values; label: string; unit: string }[] = [
  { name: "baseHours", label: "기본 시간", unit: "시간" },
  { name: "baseFee", label: "기본 요금", unit: "원" },
  { name: "extraUnitMinutes", label: "추가 단위 시간", unit: "분" },
  { name: "extraUnitFee", label: "추가 단위 요금", unit: "원" },
];

const toValues = (policy: FeePolicy | null): Values => ({
  baseHours: policy ? String(policy.baseMinutes / 60) : "",
  baseFee: policy ? String(policy.baseFee) : "",
  extraUnitMinutes: policy ? String(policy.extraUnitMinutes) : "",
  extraUnitFee: policy ? String(policy.extraUnitFee) : "",
});

const toNumber = (value: string) => (value.trim() ? Number(value) : Number.NaN);

export default function FeePolicyForm({
  merchantId,
  feePolicy,
}: Readonly<{ merchantId: number; feePolicy: FeePolicy | null }>) {
  const router = useRouter();
  const [values, setValues] = useState(() => toValues(feePolicy));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        const body = feePolicySchema.safeParse({
          baseMinutes: toNumber(values.baseHours) * 60,
          baseFee: toNumber(values.baseFee),
          extraUnitMinutes: toNumber(values.extraUnitMinutes),
          extraUnitFee: toNumber(values.extraUnitFee),
        });
        if (!body.success) {
          setError("기본 시간은 1~24시간, 추가 단위 시간은 1~180분, 요금은 0~1,000,000원으로 입력해 주세요.");
          return;
        }
        setPending(true);
        setError(null);
        try {
          await apiClient.put(`merchants/${merchantId}/fee-policy`, { json: body.data });
          setSaved(true);
          router.refresh();
        } catch (cause) {
          setError(getErrorMessage(cause, "요금표를 저장하지 못했어요."));
        } finally {
          setPending(false);
        }
      }}
    >
      {!feePolicy && <p className="text-sm text-(--tertiary-color)">아직 요금표가 없어요. 요원이 출차 때 요금을 직접 정해요.</p>}
      <FieldGroup className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {FIELDS.map(({ name, label, unit }) => (
          <Field key={name}>
            <FieldLabel htmlFor={`fee-${name}`}>
              {label} ({unit})
            </FieldLabel>
            <Input
              id={`fee-${name}`}
              inputMode="numeric"
              autoComplete="off"
              value={values[name]}
              required
              onChange={(event) => {
                setValues((current) => ({ ...current, [name]: event.target.value.replace(/\D/g, "") }));
                setSaved(false);
              }}
            />
          </Field>
        ))}
      </FieldGroup>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          요금표 저장
        </Button>
        {saved && <span className="text-sm text-emerald-700">저장했어요.</span>}
      </div>
    </form>
  );
}
