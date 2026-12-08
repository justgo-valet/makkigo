"use client";

import { Button, FieldError } from "@makkigo/ui";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import AppHeader from "@/components/layouts/AppHeader";
import { isInApp, openAppNotificationSettings } from "@/features/auth/appBridge";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useStaffName } from "@/features/settings/hooks/useStaffName";
import { useStaffPhone } from "@/features/settings/hooks/useStaffPhone";
import { formatStaffPhone } from "@/libs/staff/contracts/phone";
import { useWithdraw } from "@/features/settings/hooks/useWithdraw";
import {
  useBankAccountSetting,
  useFeePolicySetting,
  useWorkTimeSetting,
} from "@/features/settings/hooks/useWorkSettings";

import { SOCIAL_PROVIDER_LABELS, TERMS_ITEMS, formatFeePolicy, formatWorkTime, getRoleLabel } from "../settingsItems";
import PolicyPanel from "@/features/consent/components/PolicyPanel";
import BankAccountSheet from "./BankAccountSheet";
import FeePolicySheet from "./FeePolicySheet";
import NameSheet from "./NameSheet";
import PhoneSheet from "./PhoneSheet";
import SettingsRow from "./SettingsRow";
import SettingsSection from "./SettingsSection";
import WithdrawSheet from "./WithdrawSheet";
import WorkTimeSheet from "./WorkTimeSheet";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { StaffSocialAccount } from "@/libs/auth/socialAccounts";
import type { BankAccount, FeePolicy } from "@/libs/staff/contracts/settings";
import type { TermsItem } from "../settingsItems";

interface SettingsContentProps {
  staffId: number;
  staffName: string | null;
  staffPhone: string | null;
  workStartTime: string | null;
  workEndTime: string | null;
  bankAccount: BankAccount | null;
  feePolicy: FeePolicy | null;
  menu: MenuAccess;
  socialAccounts: StaffSocialAccount[];
}

const subscribeNothing = () => () => {};

export default function SettingsContent({
  staffId,
  staffName,
  staffPhone,
  workStartTime,
  workEndTime,
  bankAccount,
  feePolicy,
  menu,
  socialAccounts,
}: Readonly<SettingsContentProps>) {
  const logout = useLogout(staffId);
  const nameForm = useStaffName(staffName);
  const router = useRouter();
  const phoneForm = useStaffPhone(staffPhone, () => router.refresh());
  const workTimeForm = useWorkTimeSetting({ start: workStartTime, end: workEndTime });
  const bankAccountForm = useBankAccountSetting(bankAccount);
  const feePolicyForm = useFeePolicySetting(feePolicy);
  const withdraw = useWithdraw(staffId);
  const canOpenNotificationSettings = useSyncExternalStore(subscribeNothing, isInApp, () => false);
  const [openedTerms, setOpenedTerms] = useState<TermsItem | null>(null);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <AppHeader menu={menu} backHref="/" />

      <h1 className="mt-4 text-xl font-bold text-(--base-color)">설정</h1>

      <div className="mt-6 flex flex-col gap-6 pb-6">
        <SettingsSection title="내 정보">
          <SettingsRow>
            <span className="shrink-0">이름</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-(--tertiary-color)">{staffName ?? "이름 없음"}</span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label="이름 변경"
                onClick={nameForm.open}
              >
                변경
              </Button>
            </span>
          </SettingsRow>
          <SettingsRow>
            <span className="shrink-0">휴대폰 번호</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-(--tertiary-color) tabular-nums">
                {staffPhone ? formatStaffPhone(staffPhone) : "등록 안 됨"}
              </span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label={staffPhone ? "휴대폰 번호 변경" : "휴대폰 번호 등록"}
                onClick={phoneForm.open}
              >
                {staffPhone ? "변경" : "등록"}
              </Button>
            </span>
          </SettingsRow>
          <SettingsRow>
            <span className="shrink-0">역할</span>
            <span className="truncate text-sm text-(--tertiary-color)">{getRoleLabel(menu)}</span>
          </SettingsRow>
          <SettingsRow>
            <span className="shrink-0">근무 시간</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-(--tertiary-color)">
                {formatWorkTime(workStartTime, workEndTime)}
              </span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label="근무 시간 변경"
                onClick={workTimeForm.open}
              >
                변경
              </Button>
            </span>
          </SettingsRow>
          <SettingsRow>
            <span className="shrink-0">입금 계좌</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-(--tertiary-color)">
                {bankAccount ? `${bankAccount.bankName} ${bankAccount.accountNumber}` : "등록 안 됨"}
              </span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label="입금 계좌 변경"
                onClick={bankAccountForm.open}
              >
                변경
              </Button>
            </span>
          </SettingsRow>
          <SettingsRow>
            <span className="shrink-0">발렛 요금</span>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-(--tertiary-color)">{formatFeePolicy(feePolicy)}</span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label="발렛 요금 변경"
                onClick={feePolicyForm.open}
              >
                변경
              </Button>
            </span>
          </SettingsRow>
          {socialAccounts.map(({ id, provider, email }) => {
            const { name, iconSrc } = SOCIAL_PROVIDER_LABELS[provider];

            return (
              <SettingsRow key={id}>
                <span className="shrink-0">연동 계정</span>
                <span className="flex min-w-0 items-center gap-2 text-sm text-(--tertiary-color)">
                  <Image
                    src={iconSrc}
                    alt={name}
                    width={19}
                    height={19}
                    className="size-[19px] shrink-0 rounded-full object-contain"
                  />
                  <span className="truncate">{email ?? `${name} 계정`}</span>
                </span>
              </SettingsRow>
            );
          })}
        </SettingsSection>

        {canOpenNotificationSettings && (
          <SettingsSection title="알림 설정">
            <SettingsRow>
              <span className="min-w-0 flex-1">앱 알림</span>
              <Button
                type="button"
                variant="ghost"
                className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--primary-color) hover:bg-transparent"
                aria-label="휴대폰 알림 설정 열기"
                onClick={openAppNotificationSettings}
              >
                설정 열기
              </Button>
            </SettingsRow>
          </SettingsSection>
        )}

        <SettingsSection title="약관 및 정책">
          {TERMS_ITEMS.map((terms) => (
            <button
              key={terms.label}
              type="button"
              className="w-full cursor-pointer text-left"
              onClick={() => setOpenedTerms(terms)}
            >
              <SettingsRow>
                <span className="min-w-0 flex-1">{terms.label}</span>
                <Image
                  src="/icons/chevron_right.svg"
                  alt=""
                  aria-hidden="true"
                  width={16}
                  height={16}
                />
              </SettingsRow>
            </button>
          ))}
        </SettingsSection>

        <div className="flex flex-col gap-3">
          {logout.errorMessage && <FieldError>{logout.errorMessage}</FieldError>}
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="w-full rounded-xl text-[15px] font-semibold text-(--base-color) shadow-xs"
            disabled={logout.isLoggingOut}
            onClick={logout.logout}
          >
            {logout.isLoggingOut ? "로그아웃하는 중…" : "로그아웃"}
          </Button>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              className="h-auto px-1 py-0.5 text-sm font-normal text-(--tertiary-color) hover:bg-transparent"
              onClick={withdraw.open}
            >
              회원탈퇴
            </Button>
          </div>
        </div>
      </div>

      <NameSheet form={nameForm} />
      <PhoneSheet form={phoneForm} />
      <WorkTimeSheet form={workTimeForm} />
      <BankAccountSheet form={bankAccountForm} />
      <FeePolicySheet form={feePolicyForm} />
      <WithdrawSheet
        open={withdraw.isOpen}
        isWithdrawing={withdraw.isWithdrawing}
        errorMessage={withdraw.errorMessage}
        onConfirm={withdraw.confirm}
        onClose={withdraw.close}
      />
      {openedTerms && (
        <PolicyPanel
          title={openedTerms.label}
          content={openedTerms.content}
          onClose={() => setOpenedTerms(null)}
        />
      )}
    </div>
  );
}
