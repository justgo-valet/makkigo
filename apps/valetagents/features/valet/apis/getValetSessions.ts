import { apiClient } from "@/libs/common/api/apiClient";

import { parseValetSessionListResponse } from "../schemas/sessions";

import type { ValetSessionListResponse } from "../schemas/sessions";

const getValetSessions = async (signal?: AbortSignal): Promise<ValetSessionListResponse> => {
  const response = await apiClient.get("valet-sessions", { signal }).json<unknown>();

  return parseValetSessionListResponse(response);
};

export { getValetSessions };
