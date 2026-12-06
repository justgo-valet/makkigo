"use client";

import { Button, FieldError } from "@makkigo/ui";
import { InfoBubble } from "@makkigo/ui/components/ui/info-bubble";
import Image from "next/image";

import BoothLocationSheet from "@/features/home/components/BoothLocationSheet";
import ExitSummaryCard from "@/features/home/components/ExitSummaryCard";
import HomeActionItem from "@/features/home/components/HomeActionItem";
import HomeTicketCard from "@/features/home/components/HomeTicketCard";
import ValetStatusHeader from "@/features/home/components/ValetStatusHeader";
import { useExitCompletion } from "@/features/home/hooks/useExitCompletion";
import { useHome } from "@/features/home/hooks/useHome";
import { useHomeHeader } from "@/features/home/hooks/useHomeHeader";
import { useHomeLuckyScratch } from "@/features/luckyScratch/hooks/useHomeLuckyScratch";
import ArrivalConfirmSheet from "@/features/merchant/components/ArrivalConfirmSheet";
import MerchantSearchSheet from "@/features/merchant/components/MerchantSearchSheet";
import { useMerchantSearchFlow } from "@/features/merchant/hooks/useMerchantSearchFlow";
import PushPermissionBanner from "@/features/push/components/PushPermissionBanner";
import { usePushPermissionBanner } from "@/features/push/hooks/usePushPermissionBanner";
import ArrivalDelaySheet from "@/features/valet/components/ArrivalDelaySheet";
import BankTransferSheet from "@/features/valet/components/BankTransferSheet";
import LocationConsentSheet from "@/features/valet/components/LocationConsentSheet";
import PickupRequestSheets from "@/features/valet/components/PickupRequestSheets";
import ValetNoticeSheet from "@/features/valet/components/ValetNoticeSheet";
import { useArrivalDelayFlow } from "@/features/valet/hooks/useArrivalDelayFlow";
import { useCancelArrivalFlow } from "@/features/valet/hooks/useCancelArrivalFlow";
import { usePickupRequestFlow } from "@/features/valet/hooks/usePickupRequestFlow";

import type { HomeActionKey } from "@/features/home/homeActions";

export default function HomeContent({ kakaoMapAppKey }: Readonly<{ kakaoMapAppKey: string }>) {
  useHomeHeader();
  const home = useHome();
  const exitCompletion = useExitCompletion();
  const merchantSearch = useMerchantSearchFlow();
  const pushPermissionBanner = usePushPermissionBanner();
  const pickupRequest = usePickupRequestFlow();
  const cancelArrival = useCancelArrivalFlow();
  const arrivalDelay = useArrivalDelayFlow({ onStartArrival: merchantSearch.startArrival });
  const luckyScratch = useHomeLuckyScratch({ canShowNotice: !exitCompletion.isOpen });
  const actionHandlers: Partial<Record<HomeActionKey, () => void>> = {
    EXIT_REQUEST: pickupRequest.open,
    CANCEL_ARRIVAL: cancelArrival.open,
    ARRIVAL: merchantSearch.startArrival,
    MERCHANT_SEARCH: merchantSearch.open,
    DELAY: arrivalDelay.open,
  };

  if (home.status === "loading") return null;

  if (home.status === "error") {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3">
        <FieldError>{home.errorMessage}</FieldError>
        <Button variant="outline" onClick={home.retry}>
          다시 시도
        </Button>
      </div>
    );
  }

  return (
    <div className="[container-type:size] h-full [container-name:home]">
      <div className="flex h-full scrollbar-none flex-col gap-6 overflow-y-auto pt-4 pb-6 short:gap-3 short:pt-2 short:pb-3 [&::-webkit-scrollbar]:hidden">
        {pushPermissionBanner.isVisible && (
          <PushPermissionBanner onOpenSettings={pushPermissionBanner.openSettings} />
        )}
        <ValetStatusHeader title={home.title} badge={home.badge} metaItems={home.metaItems} />

        <div className="relative mx-auto aspect-video min-h-20 w-full max-w-sm shrink">
          <Image
            src={home.carImageUrl}
            alt={home.carImageAlt}
            fill
            unoptimized
            priority
            className="object-contain"
          />
          {home.carAction && (
            <button
              type="button"
              aria-label={home.carAction.title}
              className="absolute inset-0 rounded-xl"
              onClick={actionHandlers[home.carAction.key]}
            />
          )}
        </div>
        {(home.isCarImagePlaceholder || home.carPraise) && (
          <div className="-mt-3 flex flex-col items-center gap-1 text-center break-keep short:-mt-1 compact:hidden">
            {home.isCarImagePlaceholder && (
              <p className="text-sm text-(--tertiary-color) short:text-xs">
                차량 사진 준비 중이에요. 실제 차량과 다를 수 있어요
              </p>
            )}
            {home.carPraise && (
              <p className="text-base font-semibold text-(--primary-color) short:text-sm">
                {home.carPraise}
              </p>
            )}
          </div>
        )}

        {home.exitSummary && (
          <ExitSummaryCard
            summary={home.exitSummary}
            transfer={home.bankTransfer}
            onFeeDetailClick={pickupRequest.openFeeDetail}
          />
        )}

        <div className="flex flex-col gap-3 short:gap-2">
          {home.boothLocation.isVisible && (
            <div className="flex items-center gap-1 self-start">
              <Button
                type="button"
                variant="link"
                className="h-auto px-0 font-semibold"
                onClick={home.boothLocation.open}
              >
                <Image src="/icons/map_pin.svg" alt="" aria-hidden="true" width={20} height={20} />
                부스 위치 보기
              </Button>
              <InfoBubble label="발렛부스 설명">
                발렛부스는 요원이 차를 받아 대신 주차하고, 출차할 때 다시 가져다주는 곳이에요.
              </InfoBubble>
            </div>
          )}
          {home.actions.length > 0 && (
            <div className="grid grid-cols-2 gap-3 *:odd:last:col-span-2 short:gap-2">
              {home.actions.map((action) => (
                <HomeActionItem
                  key={action.key}
                  action={action}
                  onClick={actionHandlers[action.key]}
                />
              ))}
            </div>
          )}
          <HomeTicketCard scratchHref={luckyScratch.scratchHref} />
        </div>

        <MerchantSearchSheet
          open={merchantSearch.isSearchOpen}
          detailMerchantId={merchantSearch.detailMerchantId}
          kakaoMapAppKey={kakaoMapAppKey}
          onClose={merchantSearch.close}
          onViewMerchant={merchantSearch.viewMerchant}
          onBackToList={merchantSearch.backToList}
          onChooseMerchant={merchantSearch.chooseMerchant}
        />
        <ValetNoticeSheet
          open={merchantSearch.isMerchantRequiredOpen}
          title="업체가 선택되지 않았어요"
          description="업체 검색을 하시겠어요?"
          confirmLabel="업체 검색하기"
          closeLabel="나중에 할게요"
          onConfirm={merchantSearch.open}
          onClose={merchantSearch.close}
        />
        <ArrivalConfirmSheet
          open={merchantSearch.isArrivalOpen}
          merchantName={merchantSearch.pickedMerchant?.name ?? null}
          isSending={merchantSearch.isSending}
          errorMessage={merchantSearch.sendErrorMessage}
          onSend={merchantSearch.sendArrival}
          onClose={merchantSearch.close}
        />
        <LocationConsentSheet
          open={merchantSearch.isLocationConsentOpen}
          isSending={merchantSearch.isSending}
          errorMessage={merchantSearch.sendErrorMessage}
          onAgreeAndSend={merchantSearch.agreeLocationAndSend}
          onSendWithoutLocation={merchantSearch.sendWithoutLocation}
          onClose={merchantSearch.close}
        />
        <PickupRequestSheets flow={pickupRequest} />
        <BankTransferSheet transfer={home.bankTransfer} />
        <BoothLocationSheet location={home.boothLocation} />
        <ValetNoticeSheet
          open={cancelArrival.isOpen}
          title="도착 알림을 취소할까요?"
          description="도착 알림을 받은 발렛 요원님께 취소했다고 알려요"
          confirmLabel="도착 알림 취소하기"
          pendingLabel="취소하는 중…"
          closeLabel="닫기"
          isPending={cancelArrival.isCancelling}
          errorMessage={cancelArrival.errorMessage}
          onConfirm={cancelArrival.confirm}
          onClose={cancelArrival.close}
        />
        <ValetNoticeSheet
          open={arrivalDelay.isArrivalRequiredOpen}
          title="도착 알림을 먼저 해주세요"
          description="도착 알림을 보낸 뒤에 지연 알림을 보낼 수 있어요"
          confirmLabel="도착 알림 하러 가기"
          closeLabel="닫기"
          onConfirm={arrivalDelay.startArrival}
          onClose={arrivalDelay.close}
        />
        <ArrivalDelaySheet
          open={arrivalDelay.isSelectOpen}
          expectedArrivalTime={arrivalDelay.expectedArrivalTime}
          options={arrivalDelay.options}
          selectedOptionMinutes={arrivalDelay.selectedOptionMinutes}
          stepper={arrivalDelay.stepper}
          maxMinutes={arrivalDelay.maxMinutes}
          isSending={arrivalDelay.isSending}
          errorMessage={arrivalDelay.errorMessage}
          onSelect={arrivalDelay.select}
          onDecrease={arrivalDelay.decrease}
          onIncrease={arrivalDelay.increase}
          onSend={arrivalDelay.send}
          onClose={arrivalDelay.close}
        />
        <ValetNoticeSheet
          open={arrivalDelay.isSentOpen}
          title="지연 알림을 보냈어요"
          description={`요원님께 ${arrivalDelay.sentDelayText ?? ""} 늦어진다고 알렸어요`}
          confirmLabel="확인"
          onConfirm={arrivalDelay.close}
          onClose={arrivalDelay.close}
        />
        <ValetNoticeSheet
          open={luckyScratch.notice.isOpen}
          title="티켓 뒷면에 행운 스크래치가 있어요"
          description={luckyScratch.notice.description}
          confirmLabel="티켓 긁으러 가기"
          closeLabel="확인"
          onConfirm={luckyScratch.notice.go}
          onClose={luckyScratch.notice.close}
        />
        <ValetNoticeSheet
          open={exitCompletion.isOpen}
          title="출차가 완료됐어요"
          description={exitCompletion.description}
          confirmLabel="확인"
          onConfirm={exitCompletion.confirm}
          onClose={exitCompletion.confirm}
        />
      </div>
    </div>
  );
}
