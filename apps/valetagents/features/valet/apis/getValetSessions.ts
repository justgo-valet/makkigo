import { apiClient } from "@/libs/common/api/apiClient";

import { parseBoothValetSessionListResponse } from "../schemas/sessions";

import type { BoothValetSessionListResponse } from "../schemas/sessions";

const getValetSessions = async (signal?: AbortSignal): Promise<BoothValetSessionListResponse> => {
  const response = await apiClient.get("valet-sessions", { signal }).json<unknown>();

  return parseBoothValetSessionListResponse(response);
};

export { getValetSessions };
