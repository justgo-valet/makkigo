import { useRouter } from "next/navigation";

import {
  requestArrivalConfirm,
  stepsBackToHome,
} from "@/features/merchant/merchantMapNavigation.store";
import { useSelectedMerchant } from "@/features/merchant/selectedMerchant.store";

import type { Merchant } from "@/libs/merchant/contracts/merchants";

const HOME_PATH = "/";

/**
 * 지도 · 업체 정보에서 "이 업체 선택하기": 고른 업체로 저장하고, 들어온 만큼 뒤로 가 홈에서
 * 도착 확인 시트를 띄운다. 들어온 길을 모르면 홈으로 바꿔 넣는다.
 */
const useMerchantPick = (from: "map" | "detail") => {
  const router = useRouter();
  const selectMerchant = useSelectedMerchant((state) => state.selectMerchant);

  return ({ id, name, address }: Merchant) => {
    const merchant = { id, name, address };
    selectMerchant(merchant);
    requestArrivalConfirm(merchant);

    const steps = stepsBackToHome(from);
    if (steps) window.history.go(-steps);
    else router.replace(HOME_PATH);
  };
};

export { useMerchantPick };
