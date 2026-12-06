import { describe, expect, it } from "vitest";

import { luckyScratchHref, resolveLuckyTab } from "@/features/luckyScratch/luckyTabs";

describe("resolveLuckyTab", () => {
  it("keeps a known tab from the address", () => {
    expect(resolveLuckyTab("rules", false)).toBe("rules");
    expect(resolveLuckyTab("wins", true)).toBe("wins");
    expect(resolveLuckyTab("prizes", false)).toBe("prizes");
  });

  it("opens prizes while an event is live and my wins otherwise", () => {
    expect(resolveLuckyTab(null, true)).toBe("prizes");
    expect(resolveLuckyTab(undefined, false)).toBe("wins");
    expect(resolveLuckyTab("unknown", true)).toBe("prizes");
  });
});

describe("luckyScratchHref", () => {
  it("links to the lucky scratch page with an optional tab", () => {
    expect(luckyScratchHref()).toBe("/lucky-scratch");
    expect(luckyScratchHref("wins")).toBe("/lucky-scratch?tab=wins");
  });
});
