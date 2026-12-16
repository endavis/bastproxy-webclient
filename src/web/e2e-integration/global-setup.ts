import checkChromium from "../e2e/global-setup";
import { requireEnv } from "./proxy";

const READY_SECONDS = 60;
const PROVIDERS = [
  "test.cookbook",
  "bpwce2e.menuview",
  "bpwce2e.menuview.windowed",
  "bpwce2e.followview",
];

/**
 * Check Chromium, the environment `doit web_integration` sets, and that the proxy lists the
 * fixture plugins' data providers: they load after the web server starts, so the page could
 * otherwise open too early.
 */
export default async function globalSetup(): Promise<void> {
  checkChromium();
  const base = requireEnv("BPWC_INTEGRATION_URL");
  requireEnv("BPWC_INTEGRATION_VIEW_PASSWORD");
  const password = requireEnv("BPWC_INTEGRATION_PASSWORD");
  const deadline = Date.now() + READY_SECONDS * 1000;
  let last = "no answer";
  while (Date.now() < deadline) {
    try {
      const cookie = await login(base, password);
      const response = await fetch(`${base}/data/`, { headers: { cookie } });
      const text = await response.text();
      last = `${response.status} ${text.slice(0, 200)}`;
      if (response.ok && PROVIDERS.every((name) => text.includes(name))) return;
    } catch (error) {
      last = String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The proxy did not list ${PROVIDERS.join(" and ")} in /data/ (last: ${last}).`);
}

/** The `name=value` parts of a response's cookies, as a `cookie` header. */
function cookieHeader(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0] ?? "")
    .join("; ");
}

/** Log in with the proxy password, as the login form does, and return the session cookie header. */
async function login(base: string, password: string): Promise<string> {
  const form = await fetch(`${base}/login`);
  const html = await form.text();
  const csrf = /name='csrf' value='([^']*)'/.exec(html)?.[1];
  if (csrf === undefined) throw new Error(`the login form answered ${form.status} with no token`);
  const response = await fetch(`${base}/login`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: base,
      cookie: cookieHeader(form),
    },
    body: new URLSearchParams({ password, csrf, next: "/webclient/" }),
    redirect: "manual",
  });
  const cookie = cookieHeader(response);
  if (cookie === "") throw new Error(`login answered ${response.status} with no cookie`);
  return cookie;
}
