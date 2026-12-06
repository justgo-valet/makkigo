"use client";

import { useAppStoreUrl } from "@/features/guest/hooks/useAppStoreUrl";
import { formatLuckyEndDate } from "@/features/luckyScratch/luckyFormat";

// 진행 중인 행운 스크래치가 있으면 "앱에서만 긁을 수 있어요" 로 가입을 권한다(비회원은 긁을 수 없음)
export default function GuestAppBanner({
  luckyEndsAt = null,
}: Readonly<{ luckyEndsAt?: string | null }>) {
  const storeUrl = useAppStoreUrl();

  if (!storeUrl) return null;

  const title = luckyEndsAt
    ? "행운 스크래치는 마끼고 앱에서만 할 수 있어요"
    : "마끼고 앱으로 더 편하게 이용하세요";
  const description = luckyEndsAt
    ? `앱에 가입하고 발렛을 맡기면 티켓 뒷면을 긁어 경품을 받을 수 있어요 · ${formatLuckyEndDate(luckyEndsAt)}까지`
    : "출차 준비 · 완료를 알림으로 받아 보세요";

  return (
    <a
      href={storeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-4 flex items-center gap-3 rounded-lg bg-[#eef4fd] px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-primary/20"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-(--base-color)">
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-(--tertiary-color)">
          {description}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-[#216ed4] px-3 py-1.5 text-xs font-medium text-slate-50">
        {luckyEndsAt ? "가입하기" : "앱 받기"}
      </span>
    </a>
  );
}
