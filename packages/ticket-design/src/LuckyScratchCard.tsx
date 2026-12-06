"use client";

import type { ReactNode } from "react";

// 티켓 뒷면 행운 스크래치 카드(고객 앱 · 파트너 앱 공용) → docs/planning/lucky-scratch.md
// 앞면은 앱이 그린 티켓(TicketRenderer)을 그대로 받고, 뒷면은 금박 3칸.
// 계약(props)은 두 앱이 함께 쓰므로 필수 props 를 바꾸지 말 것. 새 기능은 선택 props 로 더한다.

export type LuckyScratchOutcome = "WIN" | "RETRY" | "LOSE";

export type LuckyScratchResult = {
  attempt: number;
  outcome: LuckyScratchOutcome;
  prizeId: number | null;
  // 서버가 정한 그림 3개: `prize:{id}` · "retry" · "car" · "ticket" · "wheel" · "parking"
  symbols: string[];
};

export type LuckyScratchPrize = { id: number; name: string; imageUrl: string | null };

export type LuckyScratchCardProps = {
  // 앞면(업체 티켓 디자인)
  front: ReactNode;
  // 이번 이벤트 상품(뒷면 "이번 상품" 줄 · 상품 그림)
  prizes: LuckyScratchPrize[];
  // 이미 기록된 시도들(attempt 오름차순)
  results: LuckyScratchResult[];
  // 지금 긁을 수 있는 칸이 있나(첫 시도 전이거나 마지막 결과가 RETRY 이고 열려 있음)
  canScratch: boolean;
  // 칸이 없을 때 뒷면 안내: 이벤트 끝 · 상품 소진
  closedReason?: "ENDED" | "SOLD_OUT" | null;
  // 처음 보일 면(알림 · "긁기" 로 들어오면 back)
  initialSide?: "front" | "back";
  // 금박을 처음 긁기 시작할 때 부름 → 서버가 결과를 정해 돌려줌(같은 attempt 를 다시 보내도 같은 결과)
  onScratch: (attempt: number) => Promise<LuckyScratchResult>;
  // 50% 이상 긁어 결과가 다 보였을 때
  onRevealed?: (result: LuckyScratchResult) => void;
  // 뒷면 아래 링크(경품 안내 · 유의사항 등)
  backFooter?: ReactNode;
};

// 자리 잡기용 최소 구현 — 고객 앱 작업에서 시안(docs/design/mocks/lucky-scratch-mock.html)대로 채운다
export function LuckyScratchCard({ front }: LuckyScratchCardProps) {
  return <div data-lucky-scratch-card>{front}</div>;
}
