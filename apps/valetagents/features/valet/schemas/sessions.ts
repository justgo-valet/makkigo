import { valetSessionListResponseSchema } from "@/libs/valet/contracts/sessions";

import type {
  ValetSession,
  ValetSessionListResponse,
} from "@/libs/valet/contracts/sessions";

const parseValetSessionListResponse = (value: unknown): ValetSessionListResponse => {
  const result = valetSessionListResponseSchema.safeParse(value);
  if (!result.success) throw new Error("유효하지 않은 차량 목록 응답입니다.");
  return result.data;
};

export { parseValetSessionListResponse };
export type { ValetSession, ValetSessionListResponse };
