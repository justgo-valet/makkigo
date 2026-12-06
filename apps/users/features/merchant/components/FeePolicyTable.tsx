import { formatDuration, formatFee } from "@/features/merchant/formatters";

import type { FeePolicy } from "@/libs/merchant/contracts/merchantDetail";

/** 기본요금 · 추가요금 두 줄. `showsNote` 면 아래에 계산 방법 문구. */
export default function FeePolicyTable({
  feePolicy,
  showsNote = true,
}: Readonly<{ feePolicy: FeePolicy; showsNote?: boolean }>) {
  const baseTime = formatDuration(feePolicy.baseMinutes);
  const extraUnit = formatDuration(feePolicy.extraUnitMinutes);

  return (
    <>
      <dl className="overflow-hidden rounded-lg border border-slate-200">
        <FeeRow label={`기본요금 · ${baseTime}`} fee={feePolicy.baseFee} />
        <FeeRow label={`추가요금 · ${extraUnit}마다`} fee={feePolicy.extraUnitFee} />
      </dl>
      {showsNote && (
        <p className="text-xs leading-[18px] break-keep text-(--tertiary-color)">
          맡기신 시각부터 {baseTime}까지는 기본요금, 이후 {extraUnit}마다 추가요금이 붙어요. 출차할
          때 이 기준으로 계산돼요.
        </p>
      )}
    </>
  );
}

function FeeRow({ label, fee }: Readonly<{ label: string; fee: number }>) {
  return (
    <div className="flex h-11 items-center justify-between gap-3 border-b border-slate-200 px-3.5 last:border-b-0">
      <dt className="text-[13px] text-(--tertiary-color)">{label}</dt>
      <dd className="text-sm font-bold text-(--base-color) tabular-nums">{formatFee(fee)}원</dd>
    </div>
  );
}
