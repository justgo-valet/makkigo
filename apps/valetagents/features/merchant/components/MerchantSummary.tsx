import { formatAddress, formatDuration, formatFee } from "../formatters";

import MerchantStatusBadge from "./MerchantStatusBadge";

import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";
import type { ReactNode } from "react";

interface MerchantSummaryProps {
  merchant: MerchantSearchItem;
  action?: ReactNode;
}

export default function MerchantSummary({ merchant, action }: Readonly<MerchantSummaryProps>) {
  const { feePolicy } = merchant;

  return (
    <section aria-label="고른 업체" className="rounded-2xl bg-white px-4 py-4 text-(--base-color)">
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 truncate text-xl font-bold">{merchant.name}</h1>
        <MerchantStatusBadge status={merchant.myStatus} />
        {action && <div className="ml-auto shrink-0">{action}</div>}
      </div>
      <p className="mt-1 text-sm text-(--tertiary-color)">{formatAddress(merchant)}</p>

      <h2 className="mt-4 text-sm font-semibold text-(--tertiary-color)">발렛 비용</h2>
      {feePolicy ? (
        <p className="mt-1 text-base leading-relaxed">
          기본요금 <Emphasis>{formatDuration(feePolicy.baseMinutes)}</Emphasis>{" "}
          <Emphasis>{formatFee(feePolicy.baseFee)}</Emphasis> 원
          <br />
          추가요금 <Emphasis>{formatDuration(feePolicy.extraUnitMinutes)}</Emphasis> 당{" "}
          <Emphasis>{formatFee(feePolicy.extraUnitFee)}</Emphasis> 원
        </p>
      ) : (
        <p className="mt-1 text-base text-(--tertiary-color)">업체가 아직 요금을 정하지 않았어요</p>
      )}
    </section>
  );
}

function Emphasis({ children }: Readonly<{ children: string }>) {
  return <span className="font-semibold text-primary">{children}</span>;
}
