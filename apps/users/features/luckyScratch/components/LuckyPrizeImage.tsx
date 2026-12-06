import Image from "next/image";

import type { LuckyPrizeSummary } from "@/libs/luckyScratch/contracts/luckyScratch";

export default function LuckyPrizeImage({
  prize,
  size,
}: Readonly<{ prize: LuckyPrizeSummary; size: number }>) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-(--surface-color)"
      style={{ width: size, height: size }}
    >
      {prize.imageUrl ? (
        <Image src={prize.imageUrl} alt="" fill unoptimized className="object-contain p-1" />
      ) : (
        <Image
          src="/icons/ticket.svg"
          alt=""
          aria-hidden="true"
          width={size / 2}
          height={size / 2}
        />
      )}
    </span>
  );
}
