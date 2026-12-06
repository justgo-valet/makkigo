import { z } from "zod";

/** 화면이 기기 위치를 받아 쓴 일을 남기는 요청. 좌표는 보내지 않는다. */
const recordLocationUseRequestSchema = z.strictObject({
  purpose: z.literal("NEARBY_MERCHANTS"),
});

type RecordLocationUseRequest = z.infer<typeof recordLocationUseRequestSchema>;
type RecordLocationUseErrorCode = "LOCATION_CONSENT_REQUIRED";

export { recordLocationUseRequestSchema };
export type { RecordLocationUseErrorCode, RecordLocationUseRequest };
