/** What a same-origin check says about the web session. */
export type SessionCheck = "expired" | "valid" | "unknown";

/** The page that answers 401 without a session and 200 with one, with no side effects. */
const SESSION_PROBE = "/data/";

/**
 * Ask the proxy whether the web session is still good. Only a 401 means it is gone: any other
 * answer, a redirect the browser hides or a failed fetch is a network drop, not an expiry.
 */
export async function checkSession(
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): Promise<SessionCheck> {
  try {
    const response = await fetchFn(SESSION_PROBE, {
      credentials: "same-origin",
      redirect: "manual",
      cache: "no-store",
    });
    if (response.status === 401) return "expired";
    if (response.status === 200) return "valid";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/** The login page's address, which sends the user back to this client's directory after login. */
export function loginUrl(location: Pick<Location, "pathname">): string {
  const slash = location.pathname.lastIndexOf("/");
  const directory = slash < 0 ? "/" : location.pathname.slice(0, slash + 1);
  return `/login?next=${directory}`;
}
