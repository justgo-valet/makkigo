// 긁는 카드 스타일. 두 앱의 Tailwind 설정과 상관없이 같게 보이도록 컴포넌트가 직접 싣는다(lsc- 접두사).
// 마끼고 디자인 시스템 색(파랑 #2170D6 · 회색)만 쓴다. 흰 카드 · 은색 긁는 칸.
export const LUCKY_SCRATCH_CSS = `
.lsc-root { --lsc-primary: #2170d6; --lsc-primary-soft: #eaf2fd; --lsc-secondary: #81a9da; --lsc-surface: #f7f9fc; --lsc-line: #e6ebf1;
  --lsc-muted: #64748b; --lsc-base: #03090f;
  display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; word-break: keep-all; }
.lsc-root, .lsc-root *, .lsc-root *::before, .lsc-root *::after { box-sizing: border-box; }
.lsc-flip { position: relative; width: 100%; perspective: 1200px; }
.lsc-inner { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .6s cubic-bezier(.3,1.15,.5,1); }
.lsc-inner.lsc-flipped { transform: rotateY(180deg); }
.lsc-face { position: absolute; inset: 0; -webkit-backface-visibility: hidden; backface-visibility: hidden; filter: drop-shadow(0 6px 18px rgba(3,9,15,.08)) drop-shadow(0 1px 2px rgba(3,9,15,.06)); }
.lsc-face.lsc-back { transform: rotateY(180deg); }
.lsc-front { cursor: pointer; border-radius: 4px; }
.lsc-front > * { width: 100% !important; height: 100% !important; }
.lsc-front:focus-visible { outline: 3px solid var(--lsc-primary); outline-offset: 3px; }
.lsc-inner.lsc-peek { animation: lsc-peek 1.6s ease-in-out .6s 1; }
@keyframes lsc-peek { 0%, 100% { transform: rotateY(0); } 22% { transform: rotateY(-20deg) translateY(-4px); } 44% { transform: rotateY(0); } 62% { transform: rotateY(-10deg) translateY(-2px); } 80% { transform: rotateY(0); } }
.lsc-glow { position: absolute; inset: 10%; border-radius: 24px; background: radial-gradient(circle, rgba(33,112,214,.35), rgba(33,112,214,0) 70%); filter: blur(18px); opacity: 0; pointer-events: none; }
.lsc-flip.lsc-peeking .lsc-glow { animation: lsc-glow 1.6s ease-in-out .6s 1; }
@keyframes lsc-glow { 22%, 62% { opacity: 1; } 0%, 44%, 80%, 100% { opacity: 0; } }

/* 뒷면: 흰 카드 · 큰 제목 · 은색 긁는 칸 */
.lsc-card { position: relative; width: 100%; height: 100%; overflow: hidden; container-type: inline-size; isolation: isolate;
  background: linear-gradient(180deg, #ffffff 0%, var(--lsc-surface) 100%); color: var(--lsc-base);
  display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; padding: 7% 8% 6%; text-align: center; }
/* 홈 티켓은 칸이 홈에 걸리지 않게 좌우 여백을 넓힌다(오른쪽 홈 → 뒷면 왼쪽 홈, 아래 양쪽 홈은 74% 높이) */
.lsc-card.lsc-side { padding-left: 16%; padding-right: 16%; }
.lsc-card.lsc-bottom { padding-left: 13%; padding-right: 13%; }
.lsc-card.lsc-land { padding: 6% 9% 5%; }
.lsc-eyebrow { position: relative; display: inline-flex; align-items: center; padding: .8cqw 2.6cqw; border-radius: 999px; background: var(--lsc-primary-soft);
  font-size: 3cqw; letter-spacing: .12em; font-weight: 700; color: var(--lsc-primary); }
.lsc-title { position: relative; margin: 0; font-size: 8.4cqw; font-weight: 700; letter-spacing: -.02em; color: var(--lsc-base); line-height: 1.15; }
.lsc-sub { position: relative; font-size: 3.9cqw; font-weight: 500; color: var(--lsc-muted); }
.lsc-card.lsc-land .lsc-title { font-size: 6cqw; }
.lsc-card.lsc-land .lsc-sub { font-size: 3cqw; }
.lsc-card.lsc-land .lsc-eyebrow, .lsc-card.lsc-land .lsc-foot { font-size: 2.3cqw; }
.lsc-chips { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 0; padding: 0; list-style: none; }
.lsc-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px 4px 4px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1px var(--lsc-line);
  font-size: 3.3cqw; font-weight: 500; color: var(--lsc-base); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.lsc-chip svg, .lsc-chip img { width: 5.5cqw; height: 5.5cqw; border-radius: 50%; object-fit: cover; flex: none; }
.lsc-row { position: relative; width: 100%; flex: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2.6cqw; }
.lsc-card.lsc-land .lsc-row { width: 84%; }
.lsc-cell { position: relative; overflow: hidden; aspect-ratio: 3 / 4; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1px var(--lsc-line), 0 2px 6px rgba(3,9,15,.05);
  transition: box-shadow .2s, transform .2s; }
.lsc-card.lsc-land .lsc-cell { aspect-ratio: 1 / 1; }
.lsc-cell.lsc-hot { box-shadow: inset 0 0 0 2px var(--lsc-primary), 0 6px 16px rgba(33,112,214,.25); transform: translateY(-2px); }
.lsc-cell.lsc-hit { animation: lsc-hit .9s ease-in-out 2; }
@keyframes lsc-hit { 50% { background: var(--lsc-primary-soft); transform: translateY(-3px) scale(1.04); } }
.lsc-pic { position: absolute; inset: 0; display: grid; place-items: center; }
.lsc-pic svg { width: 62%; height: 62%; display: block; }
.lsc-pic .lsc-prize-img { width: 74%; height: 74%; object-fit: contain; display: block; }
.lsc-foil-host { position: absolute; inset: 0; }
.lsc-foil { position: absolute; inset: 0; display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.lsc-foil.lsc-recover { animation: lsc-recover .4s cubic-bezier(.2,1.3,.4,1); }
@keyframes lsc-recover { from { transform: scale(1.15); opacity: 0; } }
.lsc-foil-off { position: absolute; inset: 0; display: grid; place-items: center; background: #eef1f5; color: #b7c0cc; font-size: 26px; font-weight: 700; }
.lsc-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.lsc-hint { position: relative; font-size: 3.3cqw; color: var(--lsc-primary); font-weight: 500; }
.lsc-card.lsc-land .lsc-hint { display: none; }
.lsc-foot { position: relative; font-size: 2.9cqw; color: #94a3b8; letter-spacing: .02em; }

/* 당첨: 칸 위에 파란 배지가 톡 튀어나온다 */
.lsc-burst { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; z-index: 2; animation: lsc-burst-out .3s ease-in 1.4s forwards; }
.lsc-rays { position: absolute; width: 150%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, rgba(33,112,214,.18) 0%, rgba(33,112,214,0) 62%); animation: lsc-pulse 1.2s ease-out infinite; }
.lsc-stamp { position: relative; padding: 2.4cqw 6cqw; border-radius: 999px; background: var(--lsc-primary); color: #fff; font-size: min(30px, 8cqw); font-weight: 700; line-height: 1;
  box-shadow: 0 10px 24px rgba(33,112,214,.35); animation: lsc-stamp .5s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes lsc-stamp { from { transform: scale(.4) translateY(12px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
@keyframes lsc-pulse { from { transform: scale(.7); opacity: 1; } to { transform: scale(1.15); opacity: 0; } }
@keyframes lsc-burst-out { to { opacity: 0; transform: scale(1.04); } }

.lsc-msg { margin: 0; min-height: 22px; text-align: center; font-size: 15px; font-weight: 700; color: var(--lsc-muted); }
.lsc-msg.lsc-tense, .lsc-msg.lsc-win { color: var(--lsc-primary); }
.lsc-actions { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
.lsc-flip-btn { border: 0; background: var(--lsc-surface); color: var(--lsc-base); border-radius: 14px; padding: 12px 20px; font: inherit; font-size: 15px; font-weight: 500; cursor: pointer; touch-action: manipulation; transition: transform .1s; }
.lsc-flip-btn:active { transform: scale(.97); }
.lsc-flip-btn.lsc-strong { width: 100%; max-width: 360px; background: var(--lsc-primary); color: #fff; font-weight: 700; }
.lsc-flip-btn:focus-visible, .lsc-reveal:focus-visible { outline: 3px solid var(--lsc-primary); outline-offset: 2px; }
.lsc-reveal { padding: 4px 8px; border: 0; background: none; color: var(--lsc-muted); font: inherit; font-size: 13px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.lsc-reveal:disabled { opacity: .5; cursor: default; }

.lsc-dust { position: fixed; z-index: 2147483000; width: 4px; height: 4px; border-radius: 50%; pointer-events: none; }
.lsc-confetti { position: fixed; z-index: 2147483000; width: 8px; height: 12px; border-radius: 3px; pointer-events: none; }
.lsc-confetti.lsc-star { width: 10px; height: 10px; border-radius: 50%; clip-path: none; }

@media (prefers-reduced-motion: reduce) {
  .lsc-inner, .lsc-inner.lsc-peek, .lsc-flip.lsc-peeking .lsc-glow, .lsc-foil.lsc-recover, .lsc-cell.lsc-hit, .lsc-burst, .lsc-rays, .lsc-stamp { animation: none !important; }
  .lsc-inner, .lsc-cell { transition: none; }
}
`;
