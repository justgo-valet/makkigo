"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { MERCHANT_SEARCH_QUERY_MAX_LENGTH } from "@/libs/merchant/contracts/merchants";

import { searchMerchants } from "../apis/merchants";

import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_ERROR_MESSAGE = "스토어를 검색하지 못했어요. 잠시 후 다시 시도해 주세요.";

type MerchantSearchView = "idle" | "loading" | "error" | "empty" | "results";

const merchantSearchQueryKey = (staffId: number, query: string) =>
  ["staff", staffId, "merchant-search", query] as const;

const useMerchantSearch = (staffId: number) => {
  const [keyword, setKeyword] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const nextQuery = keyword.trim();
    const timer = window.setTimeout(() => setDebouncedQuery(nextQuery), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const query = useQuery({
    queryKey: merchantSearchQueryKey(staffId, debouncedQuery),
    queryFn: ({ signal }) => searchMerchants(debouncedQuery, signal),
    enabled: debouncedQuery.length > 0,
    retry: false,
  });

  let view: MerchantSearchView;
  if (!keyword.trim() || !debouncedQuery) view = "idle";
  else if (keyword.trim() !== debouncedQuery || query.isPending) view = "loading";
  else if (query.isError) view = "error";
  else view = (query.data ?? []).length === 0 ? "empty" : "results";

  const merchants: MerchantSearchItem[] = view === "results" ? (query.data ?? []) : [];

  return {
    keyword,
    view,
    merchants,
    errorMessage: query.error ? getErrorMessage(query.error, SEARCH_ERROR_MESSAGE) : null,
    changeKeyword: (value: string) => setKeyword(value.slice(0, MERCHANT_SEARCH_QUERY_MAX_LENGTH)),
    clear: () => {
      setKeyword("");
      setDebouncedQuery("");
    },
    retry: query.refetch,
  };
};

export { useMerchantSearch };
export type { MerchantSearchView };
