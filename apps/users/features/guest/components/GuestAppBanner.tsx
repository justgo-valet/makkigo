"use client";

import { useAppStoreUrl } from "@/features/guest/hooks/useAppStoreUrl";

export default function GuestAppBanner() {
  const storeUrl = useAppStoreUrl();

  if (!storeUrl) return null;

  return (
    <a
      href={storeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-4 flex items-center gap-3 rounded-lg bg-[#eef4fd] px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-primary/20"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-(--base-color)">
          마끼고 앱으로 더 편하게 이용하세요
        </span>
        <span className="mt-0.5 block text-xs text-(--tertiary-color)">
          출차 준비 · 완료를 알림으로 받아 보세요
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-[#216ed4] px-3 py-1.5 text-xs font-medium text-slate-50">
        앱 받기
      </span>
    </a>
  );
}
