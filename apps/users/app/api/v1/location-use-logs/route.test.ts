import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  recordLocationUse: vi.fn(),
}));

vi.mock("@/server/auth/getCurrentUserId", () => ({ getCurrentUserId: mocks.getCurrentUserId }));
vi.mock("@/server/location/recordLocationUse", () => ({
  recordLocationUse: mocks.recordLocationUse,
}));

import { NextRequest } from "next/server";

import { POST } from "./route";

const callPost = (body: unknown) =>
  POST(
    new NextRequest("http://users:3001/api/v1/location-use-logs", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

describe("POST /api/v1/location-use-logs", () => {
  afterEach(() => vi.clearAllMocks());

  it("로그인하지 않았으면 401", async () => {
    mocks.getCurrentUserId.mockResolvedValue(null);

    const response = await callPost({ purpose: "NEARBY_MERCHANTS" });

    expect(response.status).toBe(401);
    expect(mocks.recordLocationUse).not.toHaveBeenCalled();
  });

  it.each([
    [{}],
    [{ purpose: "ARRIVAL_ETA" }],
    [{ purpose: "NEARBY_MERCHANTS", latitude: 37.5, longitude: 127 }],
  ])("목적이 지도 주변 찾기가 아니거나 다른 값(좌표 등)이 있으면 400: %j", async (body) => {
    mocks.getCurrentUserId.mockResolvedValue(7);

    const response = await callPost(body);

    expect(response.status).toBe(400);
    expect(mocks.recordLocationUse).not.toHaveBeenCalled();
  });

  it("위치기반서비스에 동의하지 않았으면 403", async () => {
    mocks.getCurrentUserId.mockResolvedValue(7);
    mocks.recordLocationUse.mockResolvedValue({
      ok: false,
      reason: "LOCATION_CONSENT_REQUIRED",
    });

    const response = await callPost({ purpose: "NEARBY_MERCHANTS" });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "LOCATION_CONSENT_REQUIRED" });
  });

  it("기록하면 204", async () => {
    mocks.getCurrentUserId.mockResolvedValue(7);
    mocks.recordLocationUse.mockResolvedValue({ ok: true });

    const response = await callPost({ purpose: "NEARBY_MERCHANTS" });

    expect(response.status).toBe(204);
    expect(mocks.recordLocationUse).toHaveBeenCalledWith(7, { purpose: "NEARBY_MERCHANTS" });
  });
});
