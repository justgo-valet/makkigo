import { apiClient } from "@/libs/common/api/apiClient";

const completePickup = async (sessionId: number): Promise<void> => {
  await apiClient.post(`valet-sessions/${sessionId}/complete`);
};

export { completePickup };
