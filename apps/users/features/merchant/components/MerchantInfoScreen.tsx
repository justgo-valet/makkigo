"use client";

import { useRouter } from "next/navigation";

import { useHiddenHeader } from "@/features/auth/hooks/useHiddenHeader";
import MerchantDetailView from "@/features/merchant/components/MerchantDetailView";
import { useMerchantPick } from "@/features/merchant/hooks/useMerchantPick";

const MAP_PATH = "/merchants";

/** 업체 정보 페이지(시안 ⑤). 지도 목록 · 업체 카드에서 들어온다. */
export default function MerchantInfoScreen({
  merchantId,
  kakaoMapAppKey,
}: Readonly<{ merchantId: number; kakaoMapAppKey: string }>) {
  useHiddenHeader();
  const router = useRouter();
  const pick = useMerchantPick("detail");

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.replace(MAP_PATH);
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <MerchantDetailView
        merchantId={merchantId}
        kakaoMapAppKey={kakaoMapAppKey}
        backLabel="지도로 돌아가기"
        onBack={goBack}
        onChoose={pick}
      />
    </div>
  );
}
