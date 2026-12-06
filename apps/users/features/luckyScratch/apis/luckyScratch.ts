import { apiClient } from "@/libs/common/api/apiClient";
import {
  currentLuckyEventResponseSchema,
  luckyWinsResponseSchema,
  valetSessionScratchRequestSchema,
  valetSessionScratchResponseSchema,
} from "@/libs/luckyScratch/contracts/luckyScratch";

const scratchValetSession = async (valetSessionId: number, attempt: number) =>
  valetSessionScratchResponseSchema.parse(
    await apiClient
      .post(`valet-sessions/${valetSessionId}/scratch`, {
        json: valetSessionScratchRequestSchema.parse({ attempt }),
      })
      .json(),
  );

const getCurrentLuckyEvent = async () =>
  currentLuckyEventResponseSchema.parse(await apiClient.get("lucky-scratch/current").json());

const getLuckyWins = async () =>
  luckyWinsResponseSchema.parse(await apiClient.get("lucky-scratch/wins").json());

const confirmLuckyWinPhone = async (scratchId: number) => {
  await apiClient.post(`lucky-scratch/${scratchId}/phone-confirmation`);
};

export { confirmLuckyWinPhone, getCurrentLuckyEvent, getLuckyWins, scratchValetSession };
