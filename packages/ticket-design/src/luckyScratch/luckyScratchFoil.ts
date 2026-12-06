// 은박 canvas 와 긁기 연출(시안의 paintFoil · cleared · dust · confetti 를 옮김)

// 앱 본문 글꼴을 그대로 쓴다(next/font 가 바꾼 글꼴 이름까지). 못 읽으면 기본 글꼴 묶음
const FALLBACK_FONT = '"Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif';
const foilFont = (canvas: HTMLCanvasElement) => getComputedStyle(canvas).fontFamily || FALLBACK_FONT;
const SILVER_STOPS = ["#f1f4f8", "#d9dfe7", "#c6cdd7", "#e9edf2"] as const;
const SCRAPE_WIDTH = 22;
const HINT_TEXT = "긁어 보세요";
const HINT_SIZE = 11;
const HINT_MIN_SIZE = 8;

const devicePixelRatio = () => Math.min(3, window.devicePixelRatio || 1);

// 은박 크기는 화면 변형(뒤집기 · 시트 열림)의 영향을 받지 않게 레이아웃 크기로 잰다
export const paintFoil = (canvas: HTMLCanvasElement) => {
  const width = canvas.offsetWidth;
  const height = canvas.offsetHeight;
  if (width === 0 || height === 0) return false;
  const dpr = devicePixelRatio();
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, SILVER_STOPS[0]);
  gradient.addColorStop(0.35, SILVER_STOPS[1]);
  gradient.addColorStop(0.62, SILVER_STOPS[2]);
  gradient.addColorStop(1, SILVER_STOPS[3]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  // 비스듬한 빛 한 줄 + 잔 반짝임
  const sheen = ctx.createLinearGradient(0, height, width, 0);
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,.75)");
  sheen.addColorStop(0.65, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < Math.round((width * height) / 260); i += 1) {
    ctx.fillRect(Math.random() * width, Math.random() * height, 1, 1);
  }
  const font = foilFont(canvas);
  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(Math.min(height * 0.42, width * 0.6))}px ${font}`;
  ctx.fillText("?", width / 2, height / 2 - 4);
  // 안내 글자는 칸 폭의 80% 안에 들게 줄이고, 8px 아래로 내려가면 그리지 않는다
  if (height >= 56) {
    ctx.font = `500 ${HINT_SIZE}px ${font}`;
    const size = Math.min(HINT_SIZE, Math.floor((HINT_SIZE * width * 0.8) / ctx.measureText(HINT_TEXT).width));
    if (size >= HINT_MIN_SIZE) {
      ctx.font = `500 ${size}px ${font}`;
      ctx.fillStyle = "#64748b";
      ctx.fillText(HINT_TEXT, width / 2, height - 6 - size / 2);
    }
  }
  return true;
};

export type FoilPoint = { x: number; y: number };

// 화면 좌표 → canvas 레이아웃 좌표(transform 으로 줄어든 상태도 맞게)
export const foilPoint = (canvas: HTMLCanvasElement, clientX: number, clientY: number): FoilPoint => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width ? canvas.offsetWidth / rect.width : 1;
  const scaleY = rect.height ? canvas.offsetHeight / rect.height : 1;
  return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
};

export const scrapeFoil = (canvas: HTMLCanvasElement, from: FoilPoint, to: FoilPoint) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = SCRAPE_WIDTH;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
};

// 투명해진 비율(11픽셀 간격 표본)
export const clearedRatio = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let cleared = 0;
  let all = 0;
  for (let k = 3; k < data.length; k += 4 * 11) {
    all += 1;
    if (data[k]! < 40) cleared += 1;
  }
  return all ? cleared / all : 0;
};

export const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 진동이 없는 기기 · 웹뷰는 무시
  }
};

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

const particle = (className: string, background: string, left: number, top: number) => {
  const node = document.createElement("span");
  node.className = className;
  node.style.background = background;
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  document.body.appendChild(node);
  return node;
};

// 긁을 때 떨어지는 금가루
export const spawnDust = (clientX: number, clientY: number) => {
  for (let k = 0; k < 2; k += 1) {
    const dust = particle("lsc-dust", pick(["#C6CDD7", "#D9DFE7", "#AEB7C3", "#E9EDF2"]), clientX, clientY);
    dust.animate?.(
      [
        { transform: "translate(-50%, -50%)", opacity: 1 },
        {
          transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 34}px), calc(-50% + ${30 + Math.random() * 46}px)) rotate(${Math.random() * 360}deg)`,
          opacity: 0,
        },
      ],
      { duration: 600 + Math.random() * 300, easing: "cubic-bezier(.3,.6,.5,1)", fill: "forwards" },
    );
    setTimeout(() => dust.remove(), 1000);
  }
};

// 당첨 꽃가루: 칸 가운데서 터져 아래로 떨어진다
export const spawnConfetti = (origin: DOMRect) => {
  const colors = ["#2170D6", "#81A9DA", "#DCE8F8", "#1A5DB5", "#B9D0EE"];
  const left = origin.left + origin.width / 2;
  const top = origin.top + origin.height / 2;
  for (let i = 0; i < 56; i += 1) {
    const piece = particle(i % 4 === 0 ? "lsc-confetti lsc-star" : "lsc-confetti", pick(colors), left, top);
    const angle = Math.random() * Math.PI * 2;
    const distance = 90 + Math.random() * 170;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 70;
    const rotation = Math.random() * 900 - 450;
    piece.animate?.(
      [
        { transform: "translate(-50%, -50%) scale(.4)", opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rotation / 2}deg) scale(1)`,
          opacity: 1,
          offset: 0.3,
        },
        {
          transform: `translate(calc(-50% + ${dx * 1.25}px), calc(-50% + ${dy + 560}px)) rotate(${rotation}deg) scale(1)`,
          opacity: 0.85,
        },
      ],
      {
        duration: 1900 + Math.random() * 700,
        delay: Math.random() * 120,
        easing: "cubic-bezier(.2,.7,.4,1)",
        fill: "forwards",
      },
    );
    setTimeout(() => piece.remove(), 3000);
  }
};
