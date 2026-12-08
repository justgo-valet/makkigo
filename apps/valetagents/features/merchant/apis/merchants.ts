import { merchantSearchResponseSchema } from "@/libs/merchant/contracts/merchants";
import { apiClient } from "@/libs/common/api/apiClient";

import type { MerchantSearchItem, RegisterMerchantBody } from "@/libs/merchant/contracts/merchants";

const searchMerchants = async (query: string, signal?: AbortSignal): Promise<MerchantSearchItem[]> => {
  const response = await apiClient.get("merchants", { searchParams: { q: query }, signal }).json<unknown>();
  const result = merchantSearchResponseSchema.safeParse(response);
  if (!result.success) throw new Error("유효하지 않은 스토어 검색 응답입니다.");
  return result.data.items;
};

const registerMerchant = async (body: RegisterMerchantBody) => {
  await apiClient.post("staff/me/merchants", { json: body });
};

const leaveMerchant = async (merchantId: number) => {
  await apiClient.delete(`staff/me/merchants/${merchantId}`);
};

export { leaveMerchant, registerMerchant, searchMerchants };
