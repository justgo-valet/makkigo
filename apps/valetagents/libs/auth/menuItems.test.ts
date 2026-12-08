import { describe, expect, it } from "vitest";

import { getMenuItems } from "./menuItems";

describe("getMenuItems", () => {
  it("shows history, valet tickets, lucky scratch, merchant QR codes and my merchants to a registered agent", () => {
    expect(getMenuItems({ role: "VALET_AGENT" })).toEqual([
      { label: "집계", href: "/history" },
      { label: "발렛 티켓", href: "/valet-tickets" },
      { label: "행운 스크래치", href: "/lucky-scratch" },
      { label: "스토어 QR", href: "/merchant-qr" },
      { label: "내 스토어", href: "/merchants" },
      { label: "설정", href: "/settings" },
    ]);
  });

  it("shows settings only while the staff is still onboarding", () => {
    expect(getMenuItems({ role: "VALET_AGENT", onboarding: true })).toEqual([
      { label: "설정", href: "/settings" },
    ]);
  });
});
