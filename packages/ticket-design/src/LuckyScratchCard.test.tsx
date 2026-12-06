import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LuckyScratchCard } from "./LuckyScratchCard";

import type { LuckyScratchCardProps } from "./LuckyScratchCard";

const props = (overrides: Partial<LuckyScratchCardProps> = {}): LuckyScratchCardProps => ({
  front: <div>앞면</div>,
  prizes: [{ id: 3, name: "치킨 기프티콘", imageUrl: "https://images.example/chicken.webp" }],
  results: [],
  canScratch: true,
  onScratch: async (attempt) => ({ attempt, outcome: "LOSE", prizeId: null, symbols: ["car", "ticket", "wheel"] }),
  ...overrides,
});

describe("LuckyScratchCard", () => {
  it("앞면과 금박 뒷면을 함께 그리고, 앞면이면 뒷면은 가린다", () => {
    const html = renderToStaticMarkup(<LuckyScratchCard {...props({ footnote: "No. 000007 · 12.31까지" })} />);
    expect(html).toContain("앞면");
    expect(html).toContain("행운 스크래치");
    expect(html).toContain("치킨 기프티콘");
    expect(html).toContain("No. 000007 · 12.31까지");
    expect(html).toContain("티켓 뒷면에 행운 스크래치가 있어요");
    expect(html).toContain("뒤집어서 긁기");
    expect(html).toMatch(/class="lsc-face lsc-back" aria-hidden="true" inert=""/);
    expect(html.match(/class="lsc-foil-host"/g)).toHaveLength(3);
  });

  it("뒷면부터 열면 한 번에 벗기기가 보인다", () => {
    const html = renderToStaticMarkup(<LuckyScratchCard {...props({ initialSide: "back" })} />);
    expect(html).toContain("같은 그림 3개가 나오면 당첨!");
    expect(html).toContain("한 번에 벗기기");
    expect(html).toContain("앞면 보기");
  });

  it("기록된 결과는 다시 열어도 같은 그림으로 보인다", () => {
    const html = renderToStaticMarkup(
      <LuckyScratchCard
        {...props({
          canScratch: false,
          results: [{ attempt: 1, outcome: "WIN", prizeId: 3, symbols: ["prize:3", "prize:3", "prize:3"] }],
        })}
      />,
    );
    expect(html).toContain("당첨! 치킨 기프티콘");
    expect(html.match(/chicken\.webp/g)?.length).toBeGreaterThanOrEqual(4);
    expect(html).not.toContain(`class="lsc-foil-host"`);
  });

  it("칸이 없으면 이유를 알린다", () => {
    const html = renderToStaticMarkup(<LuckyScratchCard {...props({ canScratch: false, closedReason: "SOLD_OUT" })} />);
    expect(html).toContain("상품이 모두 나갔어요");
    expect(html).toContain(`class="lsc-foil-off"`);
  });

  it("뒷면은 앞면을 좌우로 뒤집은 모양", () => {
    const side = renderToStaticMarkup(<LuckyScratchCard {...props({ shape: "SIDE_NOTCH" })} />);
    expect(side).toContain("at 0% 50%");
    expect(side).toContain("aspect-ratio:5 / 7");
    const stub = renderToStaticMarkup(<LuckyScratchCard {...props({ shape: "STUB_NOTCHES" })} />);
    expect(stub).toContain("at 26% 0%");
    expect(stub).toContain("aspect-ratio:7 / 5");
    expect(stub).not.toContain(`class="lsc-chips"`);
  });
});
