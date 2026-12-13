import Image from "next/image";

import { getBankLogoSrc } from "../banks";

import type { Bank } from "../banks";

export default function BankBadge({ bank }: Readonly<{ bank: Bank }>) {
  const logoSrc = getBankLogoSrc(bank);

  if (logoSrc) {
    return (
      <Image
        src={logoSrc}
        alt=""
        aria-hidden="true"
        width={36}
        height={36}
        className="shrink-0 rounded-[9px] border border-black/5"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-[9px] text-sm font-bold text-white"
      style={{ backgroundColor: bank.color }}
    >
      {bank.name.slice(0, 1)}
    </span>
  );
}
