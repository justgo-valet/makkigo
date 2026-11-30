"use client";

import { useState } from "react";

import AppHeader from "@/components/layouts/AppHeader";
import MerchantSearch from "@/features/merchant/components/MerchantSearch";

import MerchantRegisterForm from "./MerchantRegisterForm";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";
import type { BankAccount } from "@/libs/staff/contracts/settings";

interface StaffProfile {
  name: string | null;
  workStartTime: string | null;
  workEndTime: string | null;
  bankAccount: BankAccount | null;
}

interface OnboardingShellProps {
  staffId: number;
  menu: MenuAccess;
  profile: StaffProfile;
}

export default function OnboardingShell({ staffId, menu, profile }: Readonly<OnboardingShellProps>) {
  const [selection, setSelection] = useState<MerchantSearchItem | null>(null);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <AppHeader menu={menu} onBack={selection ? () => setSelection(null) : undefined} />
      <div className="mt-2 flex flex-1 flex-col">
        <MerchantSearch staffId={staffId} onKeywordChange={() => setSelection(null)} onSelect={setSelection}>
          {selection && <MerchantRegisterForm key={selection.id} merchant={selection} profile={profile} />}
        </MerchantSearch>
      </div>
    </div>
  );
}

export type { StaffProfile };
