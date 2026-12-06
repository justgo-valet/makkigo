import MerchantMapScreen from "@/features/merchant/components/MerchantMapScreen";

export default function MerchantMapPage() {
  return <MerchantMapScreen kakaoMapAppKey={process.env.KAKAO_MAP_APP_KEY ?? ""} />;
}
