import { z } from "zod";

const meResponseSchema = z.object({
  requiredConsentsAgreed: z.boolean(),
  onboardingCompleted: z.boolean(),
  /** 위치기반서비스 동의(도착 알림 예상 시각) */
  locationAgreed: z.boolean(),
  /** 업체 찾기 지도에서 내 위치를 쓸 수 있는 약관(`NEARBY_MERCHANTS_LOCATION_TERMS_VERSION` 이후)에 동의 */
  nearbyLocationAgreed: z.boolean(),
});

type MeResponse = z.infer<typeof meResponseSchema>;

export { meResponseSchema };
export type { MeResponse };
