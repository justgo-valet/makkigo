import { apiClient } from "@/libs/common/api/apiClient";

import type { RecordLocationUseRequest } from "@/libs/location/contracts/locationUse";

/** 기기 위치를 받아 쓴 사실을 남긴다(좌표는 보내지 않음). */
const recordLocationUse = async (request: RecordLocationUseRequest) => {
  await apiClient.post("location-use-logs", { json: request });
};

export { recordLocationUse };
