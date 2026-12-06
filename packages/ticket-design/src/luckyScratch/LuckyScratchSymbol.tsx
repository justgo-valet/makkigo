import type { ReactNode } from "react";

import { prizeIdOfSymbol, type LuckyScratchPrize } from "./luckyScratchState";

// 칸에 그리는 그림. 상품은 어드민이 올린 사진, 나머지는 마끼고 그림(시안 docs/design/mocks/lucky-scratch-mock.html)

const ICONS: Record<string, ReactNode> = {
  car: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M13 21l5-7.5h12l6.5 7.5z" fill="#2170D6" />
      <rect x="5" y="20" width="38" height="13" rx="5" fill="#2170D6" />
      <path d="M17.3 20.3l3-4.6h4.4v4.6zM27 15.7h2.5l3.8 4.6H27z" fill="#DCE8F8" />
      <rect x="38" y="24" width="4" height="3" rx="1.2" fill="#CFE0F5" />
      <circle cx="14.5" cy="33" r="5" fill="#1F2937" />
      <circle cx="14.5" cy="33" r="2" fill="#CBD5E1" />
      <circle cx="34" cy="33" r="5" fill="#1F2937" />
      <circle cx="34" cy="33" r="2" fill="#CBD5E1" />
    </svg>
  ),
  ticket: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#81A9DA"
        d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5z"
      />
      <path stroke="#fff" strokeWidth="1.6" strokeLinecap="round" d="M9 9v6M15 9v6M9 12h6" />
    </svg>
  ),
  wheel: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="17" fill="none" stroke="#03090F" strokeWidth="5" />
      <path
        d="M8.5 21.5c5-2.5 10-3.5 15.5-3.5s10.5 1 15.5 3.5"
        fill="none"
        stroke="#03090F"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path d="M24 27v13" stroke="#03090F" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="24" cy="25" r="5.5" fill="#2170D6" />
    </svg>
  ),
  parking: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect x="7" y="7" width="34" height="34" rx="9" fill="#2170D6" />
      <path
        fill="#fff"
        fillRule="evenodd"
        d="M18 14h8.2a7.3 7.3 0 0 1 0 14.6H22.6V35H18zm4.6 4.2v6.2h3.4a3.1 3.1 0 0 0 0-6.2z"
      />
    </svg>
  ),
  retry: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#F5C518" />
      <g
        transform="translate(8.2 8.2) scale(1.32)"
        fill="none"
        stroke="#0E3366"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
      </g>
      <text x="23.6" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0E3366">
        +1
      </text>
    </svg>
  ),
};

const GIFT = (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <rect x="8" y="18" width="32" height="24" rx="4" fill="#2170D6" />
    <rect x="6" y="13" width="36" height="8" rx="3" fill="#1A5DB5" />
    <path d="M22 13h4v29h-4z" fill="#F5C518" />
    <path
      d="M24 13c-3-6-10-7-10-2.5S20 13 24 13zm0 0c3-6 10-7 10-2.5S28 13 24 13z"
      fill="none"
      stroke="#F5C518"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
  </svg>
);

const LABELS: Record<string, string> = {
  car: "자동차",
  ticket: "티켓",
  wheel: "핸들",
  parking: "주차",
  retry: "한 번 더",
};

export const luckySymbolLabel = (symbol: string, prizes: LuckyScratchPrize[]) => {
  const prizeId = prizeIdOfSymbol(symbol);
  if (prizeId !== null) return prizes.find((prize) => prize.id === prizeId)?.name ?? "상품";
  return LABELS[symbol] ?? "그림";
};

export function LuckyScratchSymbol({ symbol, prizes }: { symbol: string; prizes: LuckyScratchPrize[] }) {
  const prizeId = prizeIdOfSymbol(symbol);
  if (prizeId !== null) {
    const prize = prizes.find((item) => item.id === prizeId);
    if (prize?.imageUrl) {
      return <img className="lsc-prize-img" src={prize.imageUrl} alt="" draggable={false} />;
    }
    return GIFT;
  }
  return ICONS[symbol] ?? GIFT;
}

export function LuckyPrizeThumb({ prize }: { prize: LuckyScratchPrize }) {
  return prize.imageUrl ? <img src={prize.imageUrl} alt="" draggable={false} /> : GIFT;
}
