import Image from "next/image";

import { BANK_ACCOUNT_UNAVAILABLE_MESSAGE } from "@/features/valet/bankAccountNotice";
import BankTransferButton from "@/features/valet/components/BankTransferButton";
import ValetFeeBreakdown from "@/features/valet/components/ValetFeeBreakdown";

import type { BankTransfer } from "@/features/valet/hooks/useBankTransfer";
import type { ValetFeeView } from "@/features/valet/valetFeeFormat";

interface PickupAcceptedContentProps {
  pickupTimeLabel: string;
  fee: ValetFeeView | null;
  isFeeExpanded: boolean;
  accountLabel: string | null;
  isAccountUnavailable: boolean;
  transfer: BankTransfer;
  onToggleFee: () => void;
}

export default function PickupAcceptedContent({
  pickupTimeLabel,
  fee,
  isFeeExpanded,
  accountLabel,
  isAccountUnavailable,
  transfer,
  onToggleFee,
}: Readonly<PickupAcceptedContentProps>) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border px-4 py-4 text-center font-bold text-(--base-color)">
        {pickupTimeLabel}
      </div>

      <div className="rounded-xl border px-4">
        {fee ? (
          <button
            type="button"
            aria-expanded={isFeeExpanded}
            className="flex w-full items-center justify-between gap-3 py-4"
            onClick={onToggleFee}
          >
            <span
              className={isFeeExpanded ? "font-bold text-(--base-color)" : "text-(--base-color)"}
            >
              발렛 요금
            </span>
            <span className="flex items-center gap-1">
              <span className="text-lg font-bold text-(--base-color)">{fee.total}</span>
              <Image
                src="/icons/chevron_right.svg"
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                className={isFeeExpanded ? "-rotate-90" : ""}
              />
            </span>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3 py-4">
            <span className="text-(--base-color)">발렛 요금</span>
            <span className="text-right text-sm text-(--tertiary-color)">요원님이 안내해요</span>
          </div>
        )}
        {fee && isFeeExpanded && (
          <div className="border-t pt-2 pb-2">
            <ValetFeeBreakdown fee={fee} size="compact" />
          </div>
        )}
      </div>

      {accountLabel && (
        <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <p className="min-w-0 text-sm break-all text-(--base-color)">
            <span className="mr-1.5">계좌번호</span>
            {accountLabel}
          </p>
          <BankTransferButton transfer={transfer} />
        </div>
      )}
      {isAccountUnavailable && (
        <p className="rounded-xl border px-4 py-3 text-sm break-keep text-(--tertiary-color)">
          {BANK_ACCOUNT_UNAVAILABLE_MESSAGE}
        </p>
      )}
    </div>
  );
}
