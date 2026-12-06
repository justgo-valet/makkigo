import { useQuery } from "@tanstack/react-query";

import { getCurrentLuckyEvent, getLuckyWins } from "@/features/luckyScratch/apis/luckyScratch";

const LUCKY_CURRENT_QUERY_KEY = ["lucky-scratch", "current"] as const;
const LUCKY_WINS_QUERY_KEY = ["lucky-scratch", "wins"] as const;

const useCurrentLuckyEvent = () =>
  useQuery({
    queryKey: LUCKY_CURRENT_QUERY_KEY,
    queryFn: getCurrentLuckyEvent,
    refetchOnMount: "always",
    retry: false,
  });

const useLuckyWins = (enabled: boolean) =>
  useQuery({
    queryKey: LUCKY_WINS_QUERY_KEY,
    queryFn: getLuckyWins,
    enabled,
    retry: false,
  });

export { LUCKY_CURRENT_QUERY_KEY, LUCKY_WINS_QUERY_KEY, useCurrentLuckyEvent, useLuckyWins };
