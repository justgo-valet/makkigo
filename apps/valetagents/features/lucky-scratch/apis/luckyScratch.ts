import { apiClient } from "@/libs/common/api/apiClient";

import type {
  CurrentLuckyEventResponse,
  LuckyTicketsResponse,
  LuckyWinsResponse,
  ScratchResponse,
} from "@/libs/luckyScratch/contracts";

const getLuckyTickets = (signal?: AbortSignal) =>
  apiClient.get("lucky-scratch/tickets", { signal }).json<LuckyTicketsResponse>();

const getCurrentLuckyEvent = (signal?: AbortSignal) =>
  apiClient.get("lucky-scratch/current", { signal }).json<CurrentLuckyEventResponse>();

const getLuckyWins = (signal?: AbortSignal) =>
  apiClient.get("lucky-scratch/wins", { signal }).json<LuckyWinsResponse>();

const scratchTicket = (sessionId: number, attempt: number) =>
  apiClient.post(`valet-sessions/${sessionId}/scratch`, { json: { attempt } }).json<ScratchResponse>();

export { getCurrentLuckyEvent, getLuckyTickets, getLuckyWins, scratchTicket };
