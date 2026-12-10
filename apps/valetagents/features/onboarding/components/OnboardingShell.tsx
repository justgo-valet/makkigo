"use client";

import { useState } from "react";

import AppHeader from "@/components/layouts/AppHeader";
import MerchantSearch from "@/features/merchant/components/MerchantSearch";
import { REGISTER_MERCHANT_MAX_COUNT } from "@/libs/merchant/contracts/merchants";

import MerchantRegisterForm from "./MerchantRegisterForm";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";
import type { BankAccount, FeePolicy } from "@/libs/staff/contracts/settings";

interface StaffProfile {
  name: string | null;
  workStartTime: string | null;
  workEndTime: string | null;
  bankAccount: BankAccount | null;
  feePolicy: FeePolicy | null;
}

interface OnboardingShellProps {
  staffId: number;
  menu: MenuAccess;
  profile: StaffProfile;
  locationConsented: boolean;
}

export default function OnboardingShell({
  staffId,
  menu,
  profile,
  locationConsented,
}: Readonly<OnboardingShellProps>) {
  const [selections, setSelections] = useState<MerchantSearchItem[]>([]);
  const select = (merchant: MerchantSearchItem) =>
    setSelections((current) =>
      current.some(({ id }) => id === merchant.id) || current.length >= REGISTER_MERCHANT_MAX_COUNT
        ? current
        : [...current, merchant],
    );
  const remove = (merchantId: number) => setSelections((current) => current.filter(({ id }) => id !== merchantId));

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <AppHeader menu={menu} onBack={selections.length > 0 ? () => setSelections([]) : undefined} />
      <div className="mt-2 flex flex-1 flex-col">
        <MerchantSearch staffId={staffId} onKeywordChange={() => {}} onSelect={select}>
          {selections.length > 0 && (
            <MerchantRegisterForm
              merchants={selections}
              profile={profile}
              locationConsented={locationConsented}
              onRemove={remove}
            />
          )}
        </MerchantSearch>
      </div>
    </div>
  );
}

export type { StaffProfile };
