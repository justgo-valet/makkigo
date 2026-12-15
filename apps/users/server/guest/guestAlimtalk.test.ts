import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    valetSession: { updateMany: vi.fn() },
    guestConsent: { create: vi.fn() },
  };
  return {
    tx,
    prisma: {
      valetSession: { findFirst: vi.fn(), update: vi.fn() },
      $transaction: vi.fn(async (run: (client: typeof tx) => unknown) => run(tx)),
    },
  };
});

vi.mock("database", () => ({ prisma: mocks.prisma }));
vi.mock("./guestSession", () => ({ findGuestSessionWhere: async () => ({ id: 1 }) }));

import { sendGuestParkedAlimtalk } from "./guestAlimtalk";

const parkedAt = new Date("2026-12-13T16:45:00Z");
const request = {
  plateNumber: "12가3456",
  phoneNumber: "01012345678",
  agreed: true as const,
  documentVersion: "2026-12-06",
};
const session = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  userId: null,
  status: "PARKED",
  parkedAt,
  guestAlimtalkCount: 0,
  merchant: { name: "마끼고 강남점" },
  ...overrides,
});

describe("sendGuestParkedAlimtalk", () => {
  const send = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.prisma.valetSession.findFirst.mockResolvedValue(session());
    mocks.tx.valetSession.updateMany.mockResolvedValue({ count: 1 });
    mocks.prisma.valetSession.update.mockResolvedValue({ guestAlimtalkCount: 1 });
    send.mockResolvedValue({ ok: true });
  });

  it("주차 완료된 비회원 세션에 보내고 번호 대신 뒤 4자리만 남긴다", async () => {
    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: true,
      alimtalk: { sentCount: 1, phoneTail: "5678", canSend: true },
    });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ receiver: "01012345678", subject: "비회원_주차완료알림" }),
    );
    expect(mocks.tx.guestConsent.create).toHaveBeenCalledWith({
      data: { valetSessionId: 5, type: "ALIMTALK", documentVersion: "2026-12-06" },
    });
    const saved = JSON.stringify(mocks.prisma.valetSession.update.mock.calls);
    expect(saved).not.toContain("01012345678");
    expect(saved).toContain("5678");
  });

  it("세션이 없으면 보내지 않는다", async () => {
    mocks.prisma.valetSession.findFirst.mockResolvedValue(null);

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: false,
      reason: "SESSION_NOT_FOUND",
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("주차 완료 전(도착 예정)에는 보내지 않는다", async () => {
    mocks.prisma.valetSession.findFirst.mockResolvedValue(
      session({ status: "ARRIVING", parkedAt: null }),
    );

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: false,
      reason: "NOT_PARKED",
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("회원 세션은 앱 알림으로 안내하므로 보내지 않는다", async () => {
    mocks.prisma.valetSession.findFirst.mockResolvedValue(session({ userId: 3 }));

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: false,
      reason: "MEMBER_SESSION",
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("한도(처음 1번 + 번호 변경 1번)를 넘으면 보내지 않는다", async () => {
    mocks.tx.valetSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: false,
      reason: "LIMIT_REACHED",
    });
    expect(mocks.tx.valetSession.updateMany).toHaveBeenCalledWith({
      where: { id: 5, guestAlimtalkCount: { lt: 2 } },
      data: { guestAlimtalkCount: { increment: 1 } },
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("두 번째 발송이면 더 보낼 수 없다고 알려 준다", async () => {
    mocks.prisma.valetSession.update.mockResolvedValue({ guestAlimtalkCount: 2 });

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toMatchObject({
      ok: true,
      alimtalk: { sentCount: 2, canSend: false },
    });
  });

  it("발송이 실패하면 횟수를 되돌리고 원인 코드만 기록한다", async () => {
    send.mockResolvedValue({ ok: false, reason: "REJECTED", code: "ALIGO_-101" });

    await expect(sendGuestParkedAlimtalk(7, request, send)).resolves.toEqual({
      ok: false,
      reason: "REJECTED",
    });
    expect(mocks.prisma.valetSession.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { guestAlimtalkCount: { decrement: 1 }, guestAlimtalkResult: "ALIGO_-101" },
    });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("01012345678");
  });
});
