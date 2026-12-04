"use client";

import { useId, useRef, useState } from "react";

import { useMerchantSearch } from "./useMerchantSearch";

import type { MerchantSearchItem } from "@/libs/merchant/contracts/merchants";
import type { FocusEvent, KeyboardEvent } from "react";

interface UseMerchantComboboxOptions {
  staffId: number;
  onKeywordChange: () => void;
  onSelect: (merchant: MerchantSearchItem) => void;
}

const getNextActiveIndex = (key: "ArrowDown" | "ArrowUp", current: number, count: number) => {
  if (key === "ArrowDown") return (current + 1) % count;
  return current <= 0 ? count - 1 : current - 1;
};

const useMerchantCombobox = ({ staffId, onKeywordChange, onSelect }: UseMerchantComboboxOptions) => {
  const search = useMerchantSearch(staffId);
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const expanded = open && search.view === "results";
  const activeIndex = expanded
    ? Math.min(Math.max(highlightedIndex, 0), search.merchants.length - 1)
    : -1;

  const select = (merchant: MerchantSearchItem) => {
    setOpen(false);
    inputRef.current?.blur();
    onSelect(merchant);
  };

  return {
    keyword: search.keyword,
    view: search.view,
    merchants: search.merchants,
    errorMessage: search.errorMessage,
    retry: () => void search.retry(),
    listboxId,
    inputRef,
    expanded,
    activeOptionId: activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined,
    getOptionId: (index: number) => `${listboxId}-${index}`,
    isActiveOption: (index: number) => activeIndex === index,
    isHighlightedOption: (index: number) => highlightedIndex === index,
    highlightOption: setHighlightedIndex,
    select,
    openList: () => setOpen(true),
    changeKeyword: (value: string) => {
      setOpen(true);
      setHighlightedIndex(-1);
      search.changeKeyword(value);
      onKeywordChange();
    },
    clear: () => {
      search.clear();
      onKeywordChange();
    },
    handleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") setOpen(false);
      if (!expanded) return;

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setHighlightedIndex(getNextActiveIndex(event.key, activeIndex, search.merchants.length));
      } else if (event.key === "Enter") {
        event.preventDefault();
        select(search.merchants[activeIndex]);
      }
    },
    handleBlur: (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    },
  };
};

export { useMerchantCombobox };
