import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendAlimtalk } from "./aligoClient";

const request = { receiver: "01012345678", subject: "제목", message: "본문", button: "{}" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stubEnv = () => {
  vi.stubEnv("ALIGO_API_KEY", "test-key");
  vi.stubEnv("ALIGO_USER_ID", "test-user");
  vi.stubEnv("ALIGO_SENDER_KEY", "test-sender-key");
  vi.stubEnv("ALIGO_SENDER_PHONE", "01000000000");
  vi.stubEnv("ALIGO_TEMPLATE_CODE_GUEST_PARKED", "UO_5362");
};

describe("sendAlimtalk", () => {
  beforeEach(stubEnv);
  afterEach(() => vi.unstubAllEnvs());

  it("설정이 없으면 호출하지 않고 NOT_CONFIGURED 를 돌려준다", async () => {
    vi.stubEnv("ALIGO_API_KEY", "");
    const fetcher = vi.fn();

    await expect(sendAlimtalk(request, fetcher)).resolves.toEqual({
      ok: false,
      reason: "NOT_CONFIGURED",
      code: "NOT_CONFIGURED",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("토큰을 받은 뒤 템플릿 코드 · 본문 · 버튼으로 보낸다", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 0, token: "tok" }))
      .mockResolvedValueOnce(json({ code: 0, message: "성공" }));

    await expect(sendAlimtalk(request, fetcher)).resolves.toEqual({ ok: true });

    const [tokenUrl] = fetcher.mock.calls[0]!;
    expect(tokenUrl).toBe("https://kakaoapi.aligo.in/akv10/token/create/30/s/");
    const [sendUrl, init] = fetcher.mock.calls[1]!;
    expect(sendUrl).toBe("https://kakaoapi.aligo.in/akv10/alimtalk/send/");
    const body = init.body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({
      apikey: "test-key",
      userid: "test-user",
      token: "tok",
      senderkey: "test-sender-key",
      tpl_code: "UO_5362",
      sender: "01000000000",
      receiver_1: "01012345678",
      subject_1: "제목",
      message_1: "본문",
      button_1: "{}",
      failover: "N",
    });
  });

  it("ALIGO_TEST_MODE=Y 면 testMode 를 붙인다", async () => {
    vi.stubEnv("ALIGO_TEST_MODE", "Y");
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 0, token: "tok" }))
      .mockResolvedValueOnce(json({ code: 0 }));

    await sendAlimtalk(request, fetcher);

    expect((fetcher.mock.calls[1]![1].body as URLSearchParams).get("testMode")).toBe("Y");
  });

  it("알리고가 거절하면 코드를 남기고 REJECTED 로 돌려준다", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 0, token: "tok" }))
      .mockResolvedValueOnce(json({ code: -101, message: "인증오류" }));

    await expect(sendAlimtalk(request, fetcher)).resolves.toEqual({
      ok: false,
      reason: "REJECTED",
      code: "ALIGO_-101",
    });
  });

  it("토큰 발급이 실패하면 보내지 않는다", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ code: -99, message: "IP 오류" }));

    await expect(sendAlimtalk(request, fetcher)).resolves.toMatchObject({
      ok: false,
      reason: "REJECTED",
      code: "ALIGO_-99",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("5xx 와 네트워크 오류는 UNAVAILABLE 로 돌려준다", async () => {
    const serverError = vi.fn().mockResolvedValueOnce(new Response("", { status: 502 }));
    const offline = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed"));

    await expect(sendAlimtalk(request, serverError)).resolves.toMatchObject({
      reason: "UNAVAILABLE",
      code: "HTTP_502",
    });
    await expect(sendAlimtalk(request, offline)).resolves.toMatchObject({
      reason: "UNAVAILABLE",
      code: "NETWORK",
    });
  });
});
