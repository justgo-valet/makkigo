import { formatAddress } from "../formatters";

import MerchantStatusBadge from "./MerchantStatusBadge";

import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";
import type { ReactNode } from "react";

interface MerchantSummaryProps {
  merchant: MerchantSearchItem;
  action?: ReactNode;
}

export default function MerchantSummary({ merchant, action }: Readonly<MerchantSummaryProps>) {
  return (
    <section aria-label="고른 스토어" className="rounded-2xl bg-white px-4 py-4 text-(--base-color)">
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 truncate text-xl font-bold">{merchant.name}</h1>
        <MerchantStatusBadge status={merchant.myStatus} />
        {action && <div className="ml-auto shrink-0">{action}</div>}
      </div>
      <p className="mt-1 text-sm text-(--tertiary-color)">{formatAddress(merchant)}</p>
    </section>
  );
}
