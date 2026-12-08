import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hasAgreedToConsent: vi.fn(),
  create: vi.fn(),
}));

vi.mock("database", () => ({ prisma: { locationUseLog: { create: mocks.create } } }));
vi.mock("@/server/consent/hasRequiredConsents", () => ({
  hasAgreedToConsent: mocks.hasAgreedToConsent,
}));

import { NEARBY_MERCHANTS_LOCATION_TERMS_VERSION } from "@/libs/consent/contracts/consents";

import { recordLocationUse } from "./recordLocationUse";

describe("recordLocationUse", () => {
  afterEach(() => vi.clearAllMocks());

  it("주변 스토어 찾기가 들어간 위치기반서비스 약관 동의가 없으면 기록하지 않고 거절", async () => {
    mocks.hasAgreedToConsent.mockResolvedValue(false);

    await expect(recordLocationUse(7, { purpose: "NEARBY_MERCHANTS" })).resolves.toEqual({
      ok: false,
      reason: "LOCATION_CONSENT_REQUIRED",
    });
    expect(mocks.hasAgreedToConsent).toHaveBeenCalledWith(
      7,
      "LOCATION_BASED_SERVICE",
      NEARBY_MERCHANTS_LOCATION_TERMS_VERSION,
    );
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("동의했으면 좌표 없이 회원 · 목적만 기록", async () => {
    mocks.hasAgreedToConsent.mockResolvedValue(true);

    await expect(recordLocationUse(7, { purpose: "NEARBY_MERCHANTS" })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: { userId: 7, purpose: "NEARBY_MERCHANTS" },
    });
  });
});
