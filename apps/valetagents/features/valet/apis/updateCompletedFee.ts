import { apiClient } from "@/libs/common/api/apiClient";

const updateCompletedFee = async (sessionId: number, fee: number) => {
  await apiClient.put(`valet-sessions/${sessionId}/fee`, { json: { fee } });
};

export { updateCompletedFee };
