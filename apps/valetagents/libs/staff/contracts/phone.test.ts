import { describe, expect, it } from "vitest";

import { formatStaffPhone, updateStaffPhoneBodySchema } from "./phone";

describe("기사 휴대폰 번호", () => {
  it("공백 · - 를 빼고 010 11자리만 받는다", () => {
    expect(updateStaffPhoneBodySchema.parse({ phoneNumber: "010-1234 5678" })).toEqual({ phoneNumber: "01012345678" });
    expect(updateStaffPhoneBodySchema.safeParse({ phoneNumber: "011-123-4567" }).success).toBe(false);
    expect(updateStaffPhoneBodySchema.safeParse({ phoneNumber: "0101234567" }).success).toBe(false);
    expect(updateStaffPhoneBodySchema.safeParse({ phoneNumber: "01012345678", extra: 1 }).success).toBe(false);
  });
  it("보여 줄 때는 - 를 넣는다", () => {
    expect(formatStaffPhone("01012345678")).toBe("010-1234-5678");
  });
});
