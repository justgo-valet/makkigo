import mixpanel from "mixpanel-browser/dist/mixpanel-core.cjs";

type AnalyticsApp = "users" | "valetagents" | "landing";
type EventProperties = Record<string, string | number | boolean>;
type TrackedProperties = Record<string, unknown>;

const TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
const LOGIN_PROVIDER_KEY = "makkigo:analytics-login-provider";
const URL_PROPERTIES = ["$current_url", "$referrer"];
const KEPT_UTM_PROPERTIES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
const CLICK_ID_PROPERTIES = [
  "dclid",
  "fbclid",
  "gclid",
  "ko_click_id",
  "li_fat_id",
  "msclkid",
  "sccid",
  "ttclid",
  "twclid",
  "wbraid",
];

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

const withoutQuery = (value: unknown) => {
  if (typeof value !== "string") return value;
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return undefined;
  }
};

const cleanProperties = (properties: TrackedProperties, app: AnalyticsApp) => {
  const cleaned: TrackedProperties = { ...properties, app };
  for (const key of URL_PROPERTIES) if (key in cleaned) cleaned[key] = withoutQuery(cleaned[key]);
  for (const key of Object.keys(cleaned)) {
    const extraUtm = key.startsWith("utm_") && !KEPT_UTM_PROPERTIES.includes(key);
    if (extraUtm || CLICK_ID_PROPERTIES.includes(key)) delete cleaned[key];
  }
  delete cleaned.current_url_search;
  return cleaned;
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
    store_google: false,
    save_referrer: false,
    skip_first_touch_marketing: true,
    hooks: { on_track: (event, properties) => [event, cleanProperties(properties, app)] },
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
