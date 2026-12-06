import { Button } from "@makkigo/ui";
import Image from "next/image";
import Link from "next/link";

// scratchHref: 긁지 않은 행운 스크래치 칸이 있으면 그 티켓 뒷면으로 가는 주소.
// 홈 높이를 늘리지 않도록 배지는 제목 줄 안에, 설명은 한 줄로 자른다.
export default function HomeTicketCard({
  scratchHref = null,
}: Readonly<{ scratchHref?: string | null }>) {
  return (
    <Button
      asChild
      variant="outline"
      className={`h-auto w-full justify-start gap-3 rounded-xl p-4 text-left whitespace-normal shadow-none short:gap-2 short:p-3 ${
        scratchHref ? "border-[#F5C518] ring-2 ring-[#F5C518]/25" : ""
      }`}
    >
      <Link href={scratchHref ?? "/ticket"}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 short:size-8">
          <Image src="/icons/ticket.svg" alt="" aria-hidden="true" width={24} height={24} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
          <span className="flex items-center gap-1.5 text-base font-bold text-(--base-color)">
            발렛 티켓
            {scratchHref && (
              <span className="rounded-full bg-[#F5C518] px-1.5 py-0.5 text-xs leading-none font-bold text-[#0E3366]">
                긁기
              </span>
            )}
          </span>
          <span
            className={`max-w-full text-sm font-normal break-keep text-(--tertiary-color) compact:hidden ${
              scratchHref ? "truncate" : ""
            }`}
          >
            {scratchHref ? "티켓 뒷면에 긁는 칸이 기다리고 있어요" : "받은 티켓을 바로 봐요"}
          </span>
        </span>
        <Image src="/icons/chevron_right.svg" alt="" aria-hidden="true" width={16} height={16} />
      </Link>
    </Button>
  );
}
