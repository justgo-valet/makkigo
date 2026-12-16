import { describe, expect, it } from "vitest";

import { createPlainTicketDesign } from "./plainTicketDesign";
import { ticketDesignSchema } from "./ticketDesign";

describe("createPlainTicketDesign", () => {
  it("스토어 이름과 띄어 쓴 차량 번호를 적은, 형식에 맞는 티켓을 만든다", () => {
    const design = createPlainTicketDesign("마끼고 성수점", "62가3214");
    expect(ticketDesignSchema.safeParse(design).success).toBe(true);
    expect(design.layers.map((layer) => (layer.type === "TEXT" ? layer.text : null))).toEqual([
      "마끼고 성수점",
      "62가 3214",
    ]);
  });
});
