// 긁는 카드 스타일. 두 앱의 Tailwind 설정과 상관없이 같게 보이도록 컴포넌트가 직접 싣는다(lsc- 접두사).
// 시안: docs/design/mocks/lucky-scratch-mock.html "D 긁기"
export const LUCKY_SCRATCH_CSS = `
.lsc-root { --lsc-spark: #f5c518; --lsc-spark-deep: #c99a00; --lsc-navy: #0e3366; --lsc-muted: #64748b; --lsc-base: #03090f;
  display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; word-break: keep-all; }
.lsc-root, .lsc-root *, .lsc-root *::before, .lsc-root *::after { box-sizing: border-box; }
.lsc-flip { position: relative; width: 100%; perspective: 1200px; }
.lsc-inner { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .7s cubic-bezier(.3,1.25,.5,1); }
.lsc-inner.lsc-flipped { transform: rotateY(180deg); }
.lsc-face { position: absolute; inset: 0; -webkit-backface-visibility: hidden; backface-visibility: hidden; filter: drop-shadow(0 3px 12px rgba(3,9,15,.2)); }
.lsc-face.lsc-back { transform: rotateY(180deg); }
.lsc-front { cursor: pointer; border-radius: 4px; }
.lsc-front > * { width: 100% !important; height: 100% !important; }
.lsc-front:focus-visible { outline: 3px solid #2170d6; outline-offset: 3px; }
.lsc-inner.lsc-peek { animation: lsc-peek 1.9s ease-in-out .6s 1; }
@keyframes lsc-peek { 0%, 100% { transform: rotateY(0); } 20% { transform: rotateY(-26deg) translateY(-6px); } 40% { transform: rotateY(0); } 58% { transform: rotateY(-15deg) translateY(-3px); } 76% { transform: rotateY(0); } }
.lsc-glow { position: absolute; inset: 8%; border-radius: 24px; background: radial-gradient(circle, rgba(245,197,24,.95), rgba(245,197,24,0) 70%); filter: blur(16px); opacity: 0; pointer-events: none; }
.lsc-flip.lsc-peeking .lsc-glow { animation: lsc-glow 1.9s ease-in-out .6s 1; }
@keyframes lsc-glow { 20%, 58% { opacity: .9; } 0%, 40%, 76%, 100% { opacity: 0; } }

.lsc-card { position: relative; width: 100%; height: 100%; overflow: hidden; container-type: inline-size; isolation: isolate;
  background: radial-gradient(120% 80% at 50% 0%, #1d4c9a 0%, #0e3366 55%, #0a2450 100%); color: #fff;
  display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; padding: 6% 9% 5%; text-align: center; }
.lsc-card::before { content: ""; position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(rgba(245,197,24,.35) 1px, transparent 1.5px); background-size: 18px 18px; opacity: .35; }
/* 홈 티켓은 칸이 홈에 걸리지 않게 좌우 여백을 넓힌다(오른쪽 홈 → 뒷면 왼쪽 홈, 아래 양쪽 홈은 74% 높이) */
.lsc-card.lsc-side { padding-left: 16%; padding-right: 16%; }
.lsc-card.lsc-bottom { padding-left: 13%; padding-right: 13%; }
.lsc-card.lsc-land { padding: 6% 9% 4%; }
.lsc-eyebrow { position: relative; font-size: 3.2cqw; letter-spacing: .3em; font-weight: 700; color: var(--lsc-spark); }
.lsc-title { position: relative; margin: 0; font-size: 9cqw; font-weight: 700; color: var(--lsc-spark); text-shadow: 0 2px 0 #7a5200; line-height: 1.1; }
.lsc-sub { position: relative; font-size: 4cqw; font-weight: 500; color: #dce8f8; }
.lsc-card.lsc-land .lsc-title { font-size: 6.4cqw; }
.lsc-card.lsc-land .lsc-sub { font-size: 3cqw; }
.lsc-card.lsc-land .lsc-eyebrow, .lsc-card.lsc-land .lsc-foot { font-size: 2.4cqw; }
.lsc-chips { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 1cqw 0 0; padding: 0; list-style: none; }
.lsc-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px 3px 4px; border-radius: 999px; background: rgba(255,255,255,.1); font-size: 3.4cqw; color: #fff; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.lsc-chip svg, .lsc-chip img { width: 5.5cqw; height: 5.5cqw; border-radius: 50%; object-fit: cover; flex: none; }
.lsc-row { position: relative; width: 100%; flex: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3cqw; }
.lsc-card.lsc-land .lsc-row { width: 86%; }
.lsc-cell { position: relative; overflow: hidden; aspect-ratio: 3 / 4; border-radius: 10px; background: #fff; box-shadow: 0 0 0 2px rgba(245,197,24,.7), 0 4px 10px rgba(0,0,0,.3); }
.lsc-card.lsc-land .lsc-cell { aspect-ratio: 1 / 1; }
.lsc-cell.lsc-hot { box-shadow: 0 0 0 3px var(--lsc-spark), 0 0 14px rgba(245,197,24,.8); }
.lsc-cell.lsc-hit { animation: lsc-hit 1s ease-in-out 3; }
@keyframes lsc-hit { 50% { background: #eaf2fd; transform: scale(1.06); } }
.lsc-pic { position: absolute; inset: 0; display: grid; place-items: center; }
.lsc-pic svg { width: 66%; height: 66%; display: block; }
.lsc-pic .lsc-prize-img { width: 78%; height: 78%; object-fit: contain; display: block; }
.lsc-foil-host { position: absolute; inset: 0; }
.lsc-foil { position: absolute; inset: 0; display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.lsc-foil.lsc-recover { animation: lsc-recover .45s cubic-bezier(.2,1.4,.4,1); }
@keyframes lsc-recover { from { transform: scale(1.25); opacity: 0; } }
.lsc-foil-off { position: absolute; inset: 0; display: grid; place-items: center; background: #3b4358; color: #9fb1d1; font-size: 26px; font-weight: 700; }
.lsc-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.lsc-hint { position: relative; font-size: 3.4cqw; color: #f5d76e; font-weight: 600; }
.lsc-card.lsc-land .lsc-hint { display: none; }
.lsc-foot { position: relative; font-size: 3cqw; color: #9fb1d1; letter-spacing: .04em; }

.lsc-burst { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; z-index: 2; animation: lsc-burst-out .35s ease-in 1.35s forwards; }
.lsc-rays { position: absolute; width: 200%; aspect-ratio: 1; border-radius: 50%; background: repeating-conic-gradient(rgba(245,197,24,.45) 0 9deg, rgba(245,197,24,0) 9deg 18deg); -webkit-mask: radial-gradient(circle, #000 18%, transparent 62%); mask: radial-gradient(circle, #000 18%, transparent 62%); animation: lsc-spin-rays 5s linear infinite; }
.lsc-stamp { position: relative; font-size: min(50px, 14cqw); font-weight: 700; line-height: 1; color: var(--lsc-spark); letter-spacing: .02em; text-shadow: 0 4px 0 var(--lsc-navy), 0 0 24px rgba(245,197,24,.85); animation: lsc-stamp .55s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes lsc-stamp { from { transform: scale(2.6) rotate(-10deg); opacity: 0; } to { transform: scale(1) rotate(-5deg); opacity: 1; } }
@keyframes lsc-spin-rays { to { transform: rotate(360deg); } }
@keyframes lsc-burst-out { to { opacity: 0; transform: scale(1.08); } }

.lsc-msg { margin: 0; min-height: 18px; text-align: center; font-size: 13px; font-weight: 700; color: var(--lsc-muted); }
.lsc-msg.lsc-tense, .lsc-msg.lsc-win { color: #2170d6; }
.lsc-actions { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.lsc-flip-btn { border: 1px solid #e5e5e5; background: #fff; color: var(--lsc-base); border-radius: 999px; padding: 9px 18px; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; touch-action: manipulation; }
.lsc-flip-btn.lsc-strong { background: var(--lsc-spark); border-color: var(--lsc-spark); color: var(--lsc-navy); box-shadow: 0 3px 0 var(--lsc-spark-deep); }
.lsc-flip-btn:focus-visible, .lsc-reveal:focus-visible { outline: 3px solid #2170d6; outline-offset: 2px; }
.lsc-reveal { padding: 4px 8px; border: 0; background: none; color: var(--lsc-muted); font: inherit; font-size: 13px; text-decoration: underline; cursor: pointer; }
.lsc-reveal:disabled { opacity: .5; cursor: default; }

.lsc-dust { position: fixed; z-index: 2147483000; width: 4px; height: 4px; border-radius: 1px; pointer-events: none; }
.lsc-confetti { position: fixed; z-index: 2147483000; width: 8px; height: 12px; border-radius: 2px; pointer-events: none; }
.lsc-confetti.lsc-star { width: 15px; height: 15px; border-radius: 0; clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }

@media (prefers-reduced-motion: reduce) {
  .lsc-inner, .lsc-inner.lsc-peek, .lsc-flip.lsc-peeking .lsc-glow, .lsc-foil.lsc-recover, .lsc-cell.lsc-hit, .lsc-burst, .lsc-rays, .lsc-stamp { animation: none !important; }
  .lsc-inner { transition: none; }
}
`;
