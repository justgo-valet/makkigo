"use client";

import { Button, FieldError } from "@makkigo/ui";
import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
} from "@makkigo/ui/components/ui/bottom-sheet";

import AppHeader from "@/components/layouts/AppHeader";
import { REGISTER_RADIUS_METERS } from "@/libs/merchant/contracts/merchants";

import { formatAddress } from "../formatters";
import { useMyMerchants } from "../hooks/useMyMerchants";

import MerchantSearch from "./MerchantSearch";
import MerchantSummary from "./MerchantSummary";
import RegisterLocationError from "./RegisterLocationError";
import RegisterLocationSheet from "./RegisterLocationSheet";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { MyMerchant } from "@/libs/merchant/contracts/merchants";

interface MyMerchantsProps {
  staffId: number;
  menu: MenuAccess;
  merchants: MyMerchant[];
  locationConsented: boolean;
}

const ADD_LABELS = { REGISTERED: "이미 등록한 스토어예요", BLOCKED: "등록할 수 없는 스토어예요" } as const;

export default function MyMerchants({ staffId, menu, merchants, locationConsented }: Readonly<MyMerchantsProps>) {
  const page = useMyMerchants(staffId, locationConsented);
  const { selection } = page;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
      {page.adding ? (
        <>
          <AppHeader menu={menu} onBack={page.goBack} />
          <h1 className="mt-4 mb-4 text-xl font-bold text-(--base-color)">스토어 추가</h1>
          <MerchantSearch staffId={staffId} onKeywordChange={page.clearSelection} onSelect={page.select}>
            {selection && (
              <div className="flex flex-1 flex-col pt-4">
                <MerchantSummary merchant={selection} />
                <div className="sticky bottom-0 mt-auto bg-(--surface-color) pt-6 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
                  <RegisterLocationError location={page.location} />
                  {page.addErrorMessage && (
                    <FieldError className="mb-3 text-center">{page.addErrorMessage}</FieldError>
                  )}
                  <Button
                    type="button"
                    size="xl"
                    className="w-full"
                    disabled={selection.myStatus !== "NONE" || page.isAdding}
                    onClick={() => page.add(selection.id)}
                  >
                    {selection.myStatus === "NONE"
                      ? page.location.isLocating
                        ? "위치를 확인하고 있어요"
                        : page.isAdding
                          ? "등록하고 있어요"
                          : "등록하기"
                      : ADD_LABELS[selection.myStatus]}
                  </Button>
                  {selection.myStatus === "NONE" && (
                    <p className="mt-2 text-center text-xs text-(--tertiary-color)">
                      스토어에서 {REGISTER_RADIUS_METERS}m 안에 있어야 등록할 수 있어요
                    </p>
                  )}
                </div>
              </div>
            )}
          </MerchantSearch>
        </>
      ) : (
        <>
          <AppHeader menu={menu} backHref="/" />
          <h1 className="mt-4 text-xl font-bold text-(--base-color)">내 스토어</h1>
          <p className="mt-1 text-sm break-keep text-(--tertiary-color)">
            등록한 스토어로 오는 차의 알림을 받고, 주차 · 출차를 처리해요.
          </p>
          <ul className="mt-6 flex flex-col gap-2.5">
            {merchants.map((merchant) => (
              <li
                key={merchant.id}
                className="flex min-h-16 items-center gap-3 rounded-xl border bg-white px-4 py-3 text-(--base-color) shadow-xs"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-semibold">{merchant.name}</span>
                  <span className="truncate text-sm text-(--tertiary-color)">{formatAddress(merchant)}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto shrink-0 px-1 py-0.5 text-sm font-normal text-(--tertiary-color) hover:bg-transparent"
                  aria-label={`${merchant.name} 등록 해제`}
                  onClick={() => page.openLeave(merchant)}
                >
                  해제
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-6 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
            <Button type="button" size="xl" className="w-full" onClick={page.startAdding}>
              + 스토어 추가
            </Button>
          </div>
        </>
      )}

      <RegisterLocationSheet location={page.location} />

      <BottomSheet open={page.leaveTarget !== null} onClose={page.closeLeave}>
        <BottomSheetContent>
          <BottomSheetHeader
            title={`${page.leaveTarget?.name ?? ""} 등록을 해제할까요?`}
            description={
              merchants.length === 1
                ? "마지막 스토어예요. 해제하면 스토어를 다시 등록해야 앱을 쓸 수 있어요."
                : "해제하면 이 스토어로 오는 차의 알림을 받지 않아요."
            }
          />
          {page.leaveErrorMessage && <FieldError className="px-5 pt-3">{page.leaveErrorMessage}</FieldError>}
          <BottomSheetFooter>
            <Button
              type="button"
              variant="destructive"
              size="xl"
              className="w-full"
              disabled={page.isLeaving}
              onClick={page.leave}
            >
              {page.isLeaving ? "해제하는 중…" : "해제하기"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="w-full text-(--tertiary-color)"
              onClick={page.closeLeave}
            >
              취소
            </Button>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
    </div>
  );
}
