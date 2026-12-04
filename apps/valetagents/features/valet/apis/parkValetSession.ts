import { apiClient } from "@/libs/common/api/apiClient";

const parkValetSession = async (sessionId: number): Promise<void> => {
  await apiClient.post(`valet-sessions/${sessionId}/park`);
};

export { parkValetSession };
