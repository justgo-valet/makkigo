import { Badge } from "@makkigo/ui";

import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";

const STATUS_BADGES = {
  REGISTERED: { label: "등록됨", tone: "info" },
  BLOCKED: { label: "등록할 수 없음", tone: "danger" },
} as const;

export default function MerchantStatusBadge({ status }: Readonly<{ status: MerchantSearchItem["myStatus"] }>) {
  if (status === "NONE") return null;
  const { label, tone } = STATUS_BADGES[status];
  return (
    <Badge tone={tone} className="px-2 py-0.5 text-xs">
      {label}
    </Badge>
  );
}
