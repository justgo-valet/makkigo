import { getErrorMessage } from "@makkigo/api-client";
import { useQuery } from "@tanstack/react-query";

import { getMapMerchants } from "@/features/merchant/apis/getMapMerchants";

const MAP_MERCHANTS_STALE_TIME_MS = 5 * 60 * 1000;
const FALLBACK_ERROR_MESSAGE = "스토어를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";

const useMapMerchants = () => {
  const { data, error, status, refetch } = useQuery({
    queryKey: ["merchants", "map"],
    queryFn: getMapMerchants,
    staleTime: MAP_MERCHANTS_STALE_TIME_MS,
    retry: 1,
  });

  return {
    status,
    merchants: data?.merchants ?? null,
    errorMessage: error ? getErrorMessage(error, FALLBACK_ERROR_MESSAGE) : null,
    retry: () => void refetch(),
  };
};

export { useMapMerchants };
