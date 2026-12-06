import { notFound } from "next/navigation";

import MerchantInfoScreen from "@/features/merchant/components/MerchantInfoScreen";
import { merchantIdSchema } from "@/libs/merchant/contracts/merchantDetail";

export default async function MerchantInfoPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const merchantId = merchantIdSchema.safeParse((await params).id);
  if (!merchantId.success) notFound();

  return (
    <MerchantInfoScreen
      merchantId={merchantId.data}
      kakaoMapAppKey={process.env.KAKAO_MAP_APP_KEY ?? ""}
    />
  );
}
