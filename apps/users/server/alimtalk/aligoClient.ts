import "server-only";

// 알리고 카카오 알림톡 API. 토큰은 발급받은 서버 IP(알리고에 등록한 IP)에서만 쓸 수 있고 수명이 짧아 발송마다 새로 받는다.
const ALIGO_BASE_URL = "https://kakaoapi.aligo.in/akv10";
const TOKEN_LIFETIME_SECONDS = 30;
const REQUEST_TIMEOUT_MS = 8_000;

const REQUIRED_ENV = [
  "ALIGO_API_KEY",
  "ALIGO_USER_ID",
  "ALIGO_SENDER_KEY",
  "ALIGO_SENDER_PHONE",
  "ALIGO_TEMPLATE_CODE_GUEST_PARKED",
] as const;

type AlimtalkFailure = {
  ok: false;
  // 화면에 보여줄 수 있는 종류. NOT_CONFIGURED 설정 없음, REJECTED 알리고가 거절(번호 · 템플릿 등), UNAVAILABLE 일시 오류
  reason: "NOT_CONFIGURED" | "REJECTED" | "UNAVAILABLE";
  // 기록용 짧은 코드 (예: ALIGO_-101, HTTP_502, TIMEOUT)
  code: string;
};
type AlimtalkResult = { ok: true } | AlimtalkFailure;

interface AlimtalkRequest {
  receiver: string;
  subject: string;
  message: string;
  button: string;
}

interface AligoConfig {
  apiKey: string;
  userId: string;
  senderKey: string;
  senderPhone: string;
  templateCode: string;
  testMode: boolean;
}

const readConfig = (): AligoConfig | null => {
  const values = REQUIRED_ENV.map((name) => process.env[name]?.trim());
  if (values.some((value) => !value)) return null;
  const [apiKey, userId, senderKey, senderPhone, templateCode] = values as string[];
  return {
    apiKey: apiKey!,
    userId: userId!,
    senderKey: senderKey!,
    senderPhone: senderPhone!,
    templateCode: templateCode!,
    testMode: process.env.ALIGO_TEST_MODE?.trim().toUpperCase() === "Y",
  };
};

const postForm = async (path: string, fields: Record<string, string>, fetcher: typeof fetch) => {
  const response = await fetcher(`${ALIGO_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) return { httpStatus: response.status, body: null };
  const body: unknown = await response.json().catch(() => null);
  return { httpStatus: response.status, body };
};

const readCode = (body: unknown): number | null => {
  if (typeof body !== "object" || body === null || !("code" in body)) return null;
  const code = Number(body.code);
  return Number.isInteger(code) ? code : null;
};

const readToken = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null || !("token" in body)) return null;
  return typeof body.token === "string" && body.token ? body.token : null;
};

const classify = (httpStatus: number, code: number | null): AlimtalkFailure => {
  if (httpStatus >= 500 || httpStatus === 429) {
    return { ok: false, reason: "UNAVAILABLE", code: `HTTP_${httpStatus}` };
  }
  return {
    ok: false,
    reason: "REJECTED",
    code: code === null ? `HTTP_${httpStatus}` : `ALIGO_${code}`,
  };
};

const sendAlimtalk = async (
  { receiver, subject, message, button }: AlimtalkRequest,
  fetcher: typeof fetch = fetch,
): Promise<AlimtalkResult> => {
  const config = readConfig();
  if (!config) return { ok: false, reason: "NOT_CONFIGURED", code: "NOT_CONFIGURED" };

  try {
    const auth = { apikey: config.apiKey, userid: config.userId };

    const tokenResponse = await postForm(
      `/token/create/${TOKEN_LIFETIME_SECONDS}/s/`,
      auth,
      fetcher,
    );
    const token = readToken(tokenResponse.body);
    if (!token) return classify(tokenResponse.httpStatus, readCode(tokenResponse.body));

    const sendResponse = await postForm(
      "/alimtalk/send/",
      {
        ...auth,
        token,
        senderkey: config.senderKey,
        tpl_code: config.templateCode,
        sender: config.senderPhone,
        receiver_1: receiver,
        subject_1: subject,
        message_1: message,
        button_1: button,
        failover: "N",
        ...(config.testMode && { testMode: "Y" }),
      },
      fetcher,
    );
    const code = readCode(sendResponse.body);
    if (sendResponse.httpStatus === 200 && code === 0) return { ok: true };
    return classify(sendResponse.httpStatus, code);
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, reason: "UNAVAILABLE", code: timedOut ? "TIMEOUT" : "NETWORK" };
  }
};

export { sendAlimtalk };
export type { AlimtalkFailure, AlimtalkRequest, AlimtalkResult };
