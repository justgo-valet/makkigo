"use client";

import { Button, FieldError } from "@makkigo/ui";

import { INPUT_CLASS } from "@/components/fieldStyles";
import MerchantSummary from "@/features/merchant/components/MerchantSummary";
import RegisterLocationError from "@/features/merchant/components/RegisterLocationError";
import RegisterLocationSheet from "@/features/merchant/components/RegisterLocationSheet";
import { useRegisterLocation } from "@/features/merchant/hooks/useRegisterLocation";
import BankAccountFields from "@/features/settings/components/BankAccountFields";
import FeePolicyFields from "@/features/settings/components/FeePolicyFields";
import WorkTimeFields from "@/features/settings/components/WorkTimeFields";
import { STAFF_NAME_MAX_LENGTH } from "@/libs/auth/contracts/staff-name";
import { REGISTER_MERCHANT_MAX_COUNT, REGISTER_RADIUS_METERS } from "@/libs/merchant/contracts/merchants";

import { useMerchantRegisterForm } from "../hooks/useMerchantRegisterForm";

import type { StaffProfile } from "./OnboardingShell";
import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";

interface MerchantRegisterFormProps {
  merchants: MerchantSearchItem[];
  profile: StaffProfile;
  locationConsented: boolean;
  onRemove: (merchantId: number) => void;
}

const LEGEND_CLASS = "text-base font-bold text-(--base-color)";

export default function MerchantRegisterForm({
  merchants,
  profile,
  locationConsented,
  onRemove,
}: Readonly<MerchantRegisterFormProps>) {
  const form = useMerchantRegisterForm(
    merchants.map(({ id }) => id),
    profile,
  );
  const location = useRegisterLocation(locationConsented);
  const blocked = merchants.some(({ myStatus }) => myStatus === "BLOCKED");
  const isBusy = form.isSaving || location.isLocating;

  return (
    <form
      className="flex flex-1 flex-col pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!form.canSubmit || location.isLocating) return;
        location.run(form.submit);
      }}
    >
      <p className={LEGEND_CLASS}>등록할 스토어 {merchants.length}곳</p>
      <p className="mt-1 text-xs text-(--tertiary-color)">
        위에서 검색해 스토어를 더 고를 수 있어요 (최대 {REGISTER_MERCHANT_MAX_COUNT}곳)
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {merchants.map((merchant) => (
          <li key={merchant.id}>
            <MerchantSummary
              merchant={merchant}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`${merchant.name} 빼기`}
                  disabled={form.isSaving}
                  onClick={() => onRemove(merchant.id)}
                >
                  빼기
                </Button>
              }
            />
          </li>
        ))}
      </ul>

      <label htmlFor="agent-name" className={`${LEGEND_CLASS} mt-6`}>
        이름
        <span aria-hidden className="ml-1 text-destructive">*</span>
      </label>
      <p className="mt-1 text-xs text-(--tertiary-color)">스토어 관리자에게 보이는 이름이에요</p>
      <input
        id="agent-name"
        type="text"
        aria-required
        autoComplete="name"
        maxLength={STAFF_NAME_MAX_LENGTH}
        disabled={form.isSaving}
        value={form.name}
        className={INPUT_CLASS}
        onChange={(event) => form.changeName(event.target.value)}
      />

      <fieldset className="mt-6">
        <legend className={LEGEND_CLASS}>
          근무 시간
          <span aria-hidden className="ml-1 text-destructive">*</span>
        </legend>
        <WorkTimeFields start={form.workTime.start} end={form.workTime.end} onChange={form.changeWorkTime} />
      </fieldset>

      <fieldset className="mt-6">
        <legend className={LEGEND_CLASS}>
          입금 계좌
          <span aria-hidden className="ml-1 text-destructive">*</span>
        </legend>
        <p className="mt-1 text-xs text-(--tertiary-color)">내가 주차한 차의 고객에게 보이는 계좌예요</p>
        <BankAccountFields values={form.bank.values} onChange={form.bank.change} disabled={form.isSaving} />
      </fieldset>

      <fieldset className="mt-6">
        <legend className={LEGEND_CLASS}>
          발렛 요금
          <span aria-hidden className="ml-1 text-destructive">*</span>
        </legend>
        <p className="mt-1 text-xs text-(--tertiary-color)">
          등록한 모든 스토어에서 내가 주차한 차는 이 요금으로 계산돼요
        </p>
        <FeePolicyFields fields={form.fee} disabled={form.isSaving} />
      </fieldset>

      <div className="sticky bottom-0 mt-auto bg-(--surface-color) pt-6 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
        <RegisterLocationError location={location} />
        {form.errorMessage && <FieldError className="mb-3 text-center">{form.errorMessage}</FieldError>}
        <Button type="submit" size="xl" className="w-full" disabled={blocked || !form.canSubmit || isBusy}>
          {blocked
            ? "등록할 수 없는 스토어를 빼 주세요"
            : location.isLocating
              ? "위치를 확인하고 있어요"
              : form.isSaving
                ? "등록하고 있어요"
                : `${merchants.length}곳 등록하기`}
        </Button>
        <p className="mt-2 text-center text-xs text-(--tertiary-color)">
          스토어에서 {REGISTER_RADIUS_METERS}m 안에 있어야 등록할 수 있어요
        </p>
        <RegisterLocationSheet location={location} />
      </div>
    </form>
  );
}
