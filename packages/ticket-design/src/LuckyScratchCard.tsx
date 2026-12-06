"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { CSSProperties, KeyboardEvent, ReactNode } from "react";

import {
  buzz,
  clearedRatio,
  foilPoint,
  paintFoil,
  scrapeFoil,
  spawnConfetti,
  spawnDust,
} from "./luckyScratch/luckyScratchFoil";
import {
  describeLuckyRound,
  findTenseCell,
  initialLuckyRound,
  nextLuckyRound,
  type LuckyRound,
  type LuckyScratchPrize,
  type LuckyScratchResult,
} from "./luckyScratch/luckyScratchState";
import { LUCKY_SCRATCH_CSS } from "./luckyScratch/luckyScratchStyles";
import { LuckyPrizeThumb, LuckyScratchSymbol, luckySymbolLabel } from "./luckyScratch/LuckyScratchSymbol";
import { getTicketAspectRatio, ticketShapeStyles } from "./TicketRenderer";

import type { FoilPoint } from "./luckyScratch/luckyScratchFoil";
import type { TicketShapePreset } from "./ticketDesign";

// 티켓 뒷면 행운 스크래치 카드(고객 앱 · 파트너 앱 공용) → docs/planning/lucky-scratch.md
// 앞면은 앱이 그린 티켓(TicketRenderer)을 그대로 받고, 뒷면은 은박 3칸.
// 계약(props)은 두 앱이 함께 쓰므로 필수 props 를 바꾸지 말 것. 새 기능은 선택 props 로 더한다.

export type {
  LuckyScratchOutcome,
  LuckyScratchPrize,
  LuckyScratchResult,
} from "./luckyScratch/luckyScratchState";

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
  // 은박을 처음 긁기 시작할 때 부름 → 서버가 결과를 정해 돌려줌(같은 attempt 를 다시 보내도 같은 결과)
  onScratch: (attempt: number) => Promise<LuckyScratchResult>;
  // 50% 이상 긁어 결과가 다 보였을 때(세 칸이 모두 열린 순간. 당첨 안내는 앱이 1.7초 뒤에 연다)
  onRevealed?: (result: LuckyScratchResult) => void;
  // 뒷면 아래 링크(경품 안내 · 유의사항 등)
  backFooter?: ReactNode;
  // ── 선택 ──
  // 앞면 티켓 모양: 뒷면을 좌우로 뒤집은 같은 모양 · 같은 비율로 그린다(없으면 3:4 직사각형)
  shape?: TicketShapePreset;
  // 뒷면 맨 아래 줄(예: "No. 000007 · 12.31까지")
  footnote?: string;
  // 긁을 칸이 있는 티켓을 처음 볼 때 한 번 들썩이며 뒤로 금빛이 비침(앱이 "처음" 을 기억해 넘김)
  attention?: boolean;
  // 앞 · 뒷면이 바뀔 때
  onSideChange?: (side: "front" | "back") => void;
  // onScratch 가 실패했을 때 상태 줄 문구(없으면 기본 문구)
  getErrorMessage?: (error: unknown) => string;
  className?: string;
};

const REVEAL_THRESHOLD = 0.5;
const CELL_INDEXES = [0, 1, 2] as const;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const DEFAULT_ERROR_MESSAGE = "긁지 못했어요. 다시 시도해 주세요";

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
};
const useReducedMotion = () =>
  useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false,
    () => false,
  );

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

// 뒷면은 앞면을 좌우로 뒤집은 모양: 오른쪽 홈 → 왼쪽 홈, 위아래 홈 74% → 26%
const mirroredShapeStyle = (shape: TicketShapePreset | undefined): CSSProperties => {
  if (!shape) return { borderRadius: "max(4px, 3%)" };
  const style = ticketShapeStyles[shape];
  const mirror = (value: unknown) =>
    typeof value === "string" ? value.replaceAll("at 100% 50%", "at 0% 50%").replaceAll("at 74%", "at 26%") : value;
  return {
    ...style,
    ...(style.maskImage ? { maskImage: mirror(style.maskImage) as string } : {}),
    ...(style.clipPath ? { clipPath: style.clipPath } : {}),
  };
};

type Triple = [boolean, boolean, boolean];
const foilKey = (attempt: number, index: number) => `${attempt}:${index}`;
const isOpenPhase = (phase: LuckyRound["phase"]) =>
  phase === "covered" || phase === "pending" || phase === "scratching";

export function LuckyScratchCard({
  front,
  prizes,
  results,
  canScratch,
  closedReason = null,
  initialSide = "front",
  onScratch,
  onRevealed,
  backFooter,
  shape,
  footnote,
  attention = false,
  onSideChange,
  getErrorMessage,
  className,
}: LuckyScratchCardProps) {
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(initialSide === "back");
  const [round, setRoundState] = useState(() => initialLuckyRound(results, canScratch));
  const [error, setError] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [peeking, setPeeking] = useState(false);

  const roundRef = useRef(round);
  const flippedRef = useRef(initialSide === "back");
  const rowRef = useRef<HTMLDivElement>(null);
  const foilsRef = useRef(new Map<string, HTMLCanvasElement>());
  const observersRef = useRef(new Map<HTMLCanvasElement, ResizeObserver>());
  const touchedRef = useRef(new WeakSet<HTMLCanvasElement>());
  const pendingRevealRef = useRef(new Set<number>());
  const revealAllRef = useRef(false);
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  const latestRef = useRef({ onScratch, onRevealed, getErrorMessage, closedReason, reduced });
  const actionsRef = useRef({ begin: () => {}, requestReveal: (_index: number) => {} });

  useEffect(() => {
    latestRef.current = { onScratch, onRevealed, getErrorMessage, closedReason, reduced };
  });

  useEffect(() => {
    const timers = timersRef.current;
    const observers = observersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      observers.forEach((observer) => observer.disconnect());
    };
  }, []);

  // 들썩임은 마운트 뒤에만(서버 렌더와 어긋나지 않게), 카드마다 한 번
  const peekedRef = useRef(false);
  useEffect(() => {
    if (!attention || peekedRef.current || flippedRef.current || roundRef.current.phase !== "covered") return;
    peekedRef.current = true;
    setPeeking(true);
  }, [attention]);

  useEffect(() => {
    if (!peeking) return;
    const timer = setTimeout(() => setPeeking(false), 2600);
    return () => clearTimeout(timer);
  }, [peeking]);

  const schedule = (task: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      task();
    }, delay);
    timersRef.current.add(timer);
  };

  const setRound = (update: (current: LuckyRound) => LuckyRound) => {
    const next = update(roundRef.current);
    roundRef.current = next;
    setRoundState(next);
  };

  const dropFoil = (canvas: HTMLCanvasElement) => {
    observersRef.current.get(canvas)?.disconnect();
    observersRef.current.delete(canvas);
    canvas.remove();
  };

  const finish = () => {
    const current = roundRef.current;
    if (current.phase !== "scratching" || !current.result) return;
    const result = current.result;
    const { reduced: still, closedReason: closed } = latestRef.current;
    setRound((value) => ({ ...value, phase: "revealed" }));
    latestRef.current.onRevealed?.(result);
    if (result.outcome === "WIN") {
      buzz([60, 40, 140]);
      if (!still) {
        setCelebrating(true);
        schedule(() => setCelebrating(false), 1700);
        const rect = rowRef.current?.getBoundingClientRect();
        if (rect) spawnConfetti(rect);
      }
    } else if (result.outcome === "RETRY") {
      buzz([30, 40, 30]);
      if (!closed) {
        schedule(() => {
          if (roundRef.current.attempt !== result.attempt) return;
          setRound(() => nextLuckyRound(result.attempt + 1));
        }, still ? 600 : 1500);
      }
    }
  };

  const reveal = (index: number) => {
    const current = roundRef.current;
    if (current.phase !== "scratching" || current.revealed[index]) return;
    const revealed = [...current.revealed] as Triple;
    revealed[index] = true;
    setRound((value) => ({ ...value, revealed }));
    const key = foilKey(current.attempt, index);
    const canvas = foilsRef.current.get(key);
    if (canvas) {
      foilsRef.current.delete(key);
      const still = latestRef.current.reduced;
      canvas.style.transition = still ? "none" : "opacity .3s";
      canvas.style.opacity = "0";
      canvas.style.pointerEvents = "none";
      schedule(() => dropFoil(canvas), still ? 0 : 320);
    }
    buzz(15);
    if (revealed.every(Boolean)) schedule(finish, latestRef.current.reduced ? 0 : 380);
  };

  const revealRest = () => {
    const rest = CELL_INDEXES.filter((index) => !roundRef.current.revealed[index]);
    rest.forEach((index, order) => schedule(() => reveal(index), order * 280));
  };

  const begin = () => {
    const current = roundRef.current;
    if (current.phase !== "covered") return;
    const { attempt } = current;
    setError(null);
    setRound((value) => ({ ...value, phase: "pending" }));
    latestRef.current.onScratch(attempt).then(
      (result) => {
        if (roundRef.current.attempt !== attempt || roundRef.current.phase !== "pending") return;
        setRound((value) => ({ ...value, phase: "scratching", result }));
        if (revealAllRef.current) {
          revealAllRef.current = false;
          revealRest();
        } else {
          pendingRevealRef.current.forEach(reveal);
        }
        pendingRevealRef.current.clear();
      },
      (failure: unknown) => {
        if (roundRef.current.attempt !== attempt) return;
        pendingRevealRef.current.clear();
        revealAllRef.current = false;
        setRound((value) => ({ ...value, phase: "covered" }));
        setError(latestRef.current.getErrorMessage?.(failure) ?? DEFAULT_ERROR_MESSAGE);
      },
    );
  };

  const requestReveal = (index: number) => {
    const { phase } = roundRef.current;
    if (phase === "scratching") reveal(index);
    else if (phase === "pending") pendingRevealRef.current.add(index);
  };

  const revealAll = () => {
    const { phase } = roundRef.current;
    if (phase === "covered") {
      revealAllRef.current = true;
      begin();
    } else if (phase === "pending") {
      revealAllRef.current = true;
    } else if (phase === "scratching") {
      revealRest();
    }
  };

  useEffect(() => {
    actionsRef.current = { begin, requestReveal };
  });

  // 은박 canvas 한 장에 긁기 입력을 붙인다(포인터, 포인터가 없는 옛 웹뷰는 터치)
  const bindFoil = (canvas: HTMLCanvasElement, attempt: number, index: number) => {
    let drawing = false;
    let last: FoilPoint = { x: 0, y: 0 };
    let moves = 0;
    let distance = 0;
    const canInteract = () => {
      const current = roundRef.current;
      return (
        flippedRef.current &&
        current.attempt === attempt &&
        isOpenPhase(current.phase) &&
        !current.revealed[index]
      );
    };
    const start = (clientX: number, clientY: number) => {
      if (!canInteract()) return false;
      touchedRef.current.add(canvas);
      actionsRef.current.begin();
      drawing = true;
      last = foilPoint(canvas, clientX, clientY);
      scrapeFoil(canvas, last, { x: last.x + 0.1, y: last.y });
      return true;
    };
    const move = (clientX: number, clientY: number) => {
      if (!drawing) return;
      const point = foilPoint(canvas, clientX, clientY);
      distance += Math.hypot(point.x - last.x, point.y - last.y);
      scrapeFoil(canvas, last, point);
      last = point;
      moves += 1;
      if (moves % 3 === 0 && !latestRef.current.reduced) spawnDust(clientX, clientY);
      if (distance > 70) {
        distance = 0;
        buzz(4);
      }
      if (moves % 8 === 0 && clearedRatio(canvas) > REVEAL_THRESHOLD) {
        drawing = false;
        actionsRef.current.requestReveal(index);
      }
    };
    const end = () => {
      if (!drawing) return;
      drawing = false;
      if (clearedRatio(canvas) > REVEAL_THRESHOLD) actionsRef.current.requestReveal(index);
    };

    if ("PointerEvent" in window) {
      canvas.addEventListener("pointerdown", (event) => {
        if (!start(event.clientX, event.clientY)) return;
        event.preventDefault();
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // 캡처를 못 해도 긁기는 계속된다
        }
      });
      canvas.addEventListener("pointermove", (event) => move(event.clientX, event.clientY));
      canvas.addEventListener("pointerup", end);
      canvas.addEventListener("pointercancel", end);
      return;
    }
    const touchOf = (event: TouchEvent) => event.touches[0] ?? event.changedTouches[0];
    canvas.addEventListener(
      "touchstart",
      (event) => {
        const touch = touchOf(event);
        if (touch && start(touch.clientX, touch.clientY)) event.preventDefault();
      },
      { passive: false },
    );
    canvas.addEventListener(
      "touchmove",
      (event) => {
        const touch = touchOf(event);
        if (!touch || !drawing) return;
        event.preventDefault();
        move(touch.clientX, touch.clientY);
      },
      { passive: false },
    );
    canvas.addEventListener("touchend", end);
    canvas.addEventListener("touchcancel", end);
  };

  // 칸 자리(host)에 은박을 붙인다. 다시 그려져도 같은 canvas 를 옮겨 붙여 긁은 자국을 지킨다.
  const attachHost = (attempt: number, index: number, host: HTMLDivElement | null) => {
    if (!host) return;
    const key = foilKey(attempt, index);
    const existing = foilsRef.current.get(key);
    if (existing) {
      if (existing.parentElement !== host) host.appendChild(existing);
      return;
    }
    const current = roundRef.current;
    if (current.attempt !== attempt || !isOpenPhase(current.phase) || current.revealed[index]) return;
    const canvas = document.createElement("canvas");
    canvas.className = current.recovered ? "lsc-foil lsc-recover" : "lsc-foil";
    canvas.setAttribute("aria-hidden", "true");
    foilsRef.current.set(key, canvas);
    host.appendChild(canvas);
    paintFoil(canvas);
    if (typeof ResizeObserver !== "undefined") {
      // 처음 그릴 때 크기가 없었거나 화면 크기가 바뀌면, 아직 긁지 않은 은박은 다시 칠한다
      const observer = new ResizeObserver(() => {
        if (!touchedRef.current.has(canvas)) paintFoil(canvas);
      });
      observer.observe(canvas);
      observersRef.current.set(canvas, observer);
    }
    bindFoil(canvas, attempt, index);
  };

  const flip = () => {
    const next = !flippedRef.current;
    flippedRef.current = next;
    setFlipped(next);
    setPeeking(false);
    onSideChange?.(next ? "back" : "front");
  };

  const onFrontKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    flip();
  };

  const land = shape === "STUB_NOTCHES";
  const aspectRatio = (shape && getTicketAspectRatio(shape)) ?? "3 / 4";
  const open = isOpenPhase(round.phase);
  const tense = findTenseCell(round);
  const hit = round.phase === "revealed" && round.result !== null && round.result.outcome !== "LOSE";
  const message = describeLuckyRound({ round, flipped, closedReason, prizes, error });

  return (
    <div className={cx("lsc-root", className)} data-lucky-scratch-card>
      <style href="makkigo-lucky-scratch" precedence="default">
        {LUCKY_SCRATCH_CSS}
      </style>
      <div className={cx("lsc-flip", peeking && "lsc-peeking")} style={{ aspectRatio }}>
        <div className="lsc-glow" aria-hidden="true" />
        <div className={cx("lsc-inner", flipped && "lsc-flipped", peeking && "lsc-peek")}>
          <div
            className="lsc-face lsc-front"
            role="button"
            tabIndex={flipped ? -1 : 0}
            aria-label={open ? "티켓 뒤집어서 긁기" : "티켓 뒷면 보기"}
            aria-hidden={flipped}
            style={{ pointerEvents: flipped ? "none" : undefined }}
            onClick={flip}
            onKeyDown={onFrontKeyDown}
          >
            {front}
          </div>
          <div
            className="lsc-face lsc-back"
            aria-hidden={!flipped}
            inert={!flipped}
            style={{ pointerEvents: flipped ? undefined : "none" }}
          >
            <section
              className={cx(
                "lsc-card",
                land && "lsc-land",
                shape === "SIDE_NOTCH" && "lsc-side",
                shape === "BOTTOM_NOTCHES" && "lsc-bottom",
              )}
              style={mirroredShapeStyle(shape)}
              aria-label="티켓 뒷면 행운 스크래치"
            >
              <span className="lsc-eyebrow">MAKKIGO</span>
              <h3 className="lsc-title">행운 스크래치</h3>
              <span className="lsc-sub">같은 그림 3개가 나오면 당첨!</span>
              {!land && prizes.length > 0 && (
                <ul className="lsc-chips" aria-label="이번 상품">
                  {prizes.map((prize) => (
                    <li key={prize.id} className="lsc-chip">
                      <LuckyPrizeThumb prize={prize} />
                      {prize.name}
                    </li>
                  ))}
                </ul>
              )}
              <div ref={rowRef} className="lsc-row" role="group" aria-label="긁는 칸 3개">
                {CELL_INDEXES.map((index) => {
                  const symbol = round.result && round.phase !== "covered" ? round.result.symbols[index] : undefined;
                  const shown = round.phase === "revealed" || round.revealed[index];
                  return (
                    <div
                      key={`${round.attempt}-${index}`}
                      className={cx("lsc-cell", tense?.index === index && "lsc-hot", hit && "lsc-hit")}
                    >
                      <div className="lsc-pic">
                        {symbol && <LuckyScratchSymbol symbol={symbol} prizes={prizes} />}
                      </div>
                      <span className="lsc-sr">
                        {`${index + 1}번째 칸: ${shown && symbol ? luckySymbolLabel(symbol, prizes) : "가려져 있음"}`}
                      </span>
                      {open && (
                        <div
                          className="lsc-foil-host"
                          style={{ pointerEvents: round.revealed[index] ? "none" : undefined }}
                          ref={(node) => attachHost(round.attempt, index, node)}
                        />
                      )}
                      {round.phase === "closed" && (
                        <div className="lsc-foil-off" aria-hidden="true">
                          ?
                        </div>
                      )}
                    </div>
                  );
                })}
                {celebrating && (
                  <div className="lsc-burst" aria-hidden="true">
                    <div className="lsc-rays" />
                    <div className="lsc-stamp">당첨!</div>
                  </div>
                )}
              </div>
              {open && <span className="lsc-hint">손가락으로 문질러 긁어 보세요</span>}
              {footnote && <span className="lsc-foot">{footnote}</span>}
            </section>
          </div>
        </div>
      </div>
      <p
        className={cx("lsc-msg", message.tone === "tense" && "lsc-tense", message.tone === "win" && "lsc-win")}
        role="status"
      >
        {message.text}
      </p>
      <div className="lsc-actions">
        <button
          type="button"
          className={cx("lsc-flip-btn", !flipped && open && "lsc-strong")}
          aria-pressed={flipped}
          onClick={flip}
        >
          <span aria-hidden="true">↻</span> {flipped ? "앞면 보기" : open ? "뒤집어서 긁기" : "뒷면 보기"}
        </button>
        {flipped && open && (
          <button type="button" className="lsc-reveal" onClick={revealAll}>
            한 번에 벗기기
          </button>
        )}
      </div>
      {backFooter}
    </div>
  );
}
