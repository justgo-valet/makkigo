import mixpanel from "mixpanel-browser/dist/mixpanel-core.cjs";

type AnalyticsApp = "users" | "valetagents" | "landing";
type EventProperties = Record<string, string | number | boolean>;

const TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const LOGIN_PROVIDER_KEY = "makkigo:analytics-login-provider";

let ready = false;
let pendingUserId: string | null = null;

const readLoginProvider = () => {
  try {
    const provider = window.sessionStorage.getItem(LOGIN_PROVIDER_KEY);
    window.sessionStorage.removeItem(LOGIN_PROVIDER_KEY);
    return provider;
  } catch {
    return null;
  }
};

const identify = (userId: string) => {
  const previousUserId: unknown = mixpanel.get_property("$user_id");
  if (previousUserId && previousUserId !== userId) mixpanel.reset();
  mixpanel.identify(userId);
  const provider = readLoginProvider();
  if (provider) mixpanel.track("Logged In", { provider });
};

const initAnalytics = (app: AnalyticsApp) => {
  if (ready || !TOKEN) return;
  mixpanel.init(TOKEN, {
    persistence: "localStorage",
    ip: false,
    track_pageview: "url-with-path",
    hooks: { before_track: (event, properties) => [event, { ...properties, app }] },
  });
  ready = true;
  if (pendingUserId) identify(pendingUserId);
};

const identifyUser = (userId: string) => {
  if (ready) identify(userId);
  else pendingUserId = userId;
};

const startLogin = (provider: string) => {
  try {
    window.sessionStorage.setItem(LOGIN_PROVIDER_KEY, provider);
  } catch {}
};

const track = (event: string, properties?: EventProperties) => {
  if (ready) mixpanel.track(event, properties);
};

const resetAnalytics = () => {
  pendingUserId = null;
  if (ready) mixpanel.reset();
};

export { identifyUser, initAnalytics, resetAnalytics, startLogin, track };
export type { AnalyticsApp };
