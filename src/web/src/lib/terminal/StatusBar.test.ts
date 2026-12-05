import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ConnectionState } from "../protocol";
import StatusBar from "./StatusBar.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

function render(
  change: Partial<ConnectionState>,
  helloSeen = false,
  loginHref: string | null = "/login?next=/webclient/",
): string {
  const state: ConnectionState = {
    status: "connecting",
    message: null,
    proxy: null,
    topics: [],
    topicHints: {},
    packages: [],
    retryInMs: null,
    viewOnly: false,
    lastClose: null,
    ...change,
  };
  app = mount(StatusBar, {
    target,
    props: { state, helloSeen, loginHref: loginHref ?? undefined },
  });
  flushSync();
  return target.textContent ?? "";
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
});

describe("StatusBar", () => {
  it.each([
    [{ status: "connecting" }, "Connecting"],
    [{ status: "open", proxy: "9.9" }, "Connected to proxy 9.9"],
    [{ status: "open" }, "Connected"],
    [{ status: "reconnecting", retryInMs: 1500 }, "Reconnecting in 2 s"],
    [{ status: "reconnecting" }, "Reconnecting"],
    [{ status: "update-client" }, "Update the web client"],
    [{ status: "session-ended" }, "Session ended"],
    [{ status: "closed" }, "Disconnected"],
  ] satisfies [Partial<ConnectionState>, string][])("shows %j", (change, expected) => {
    expect(render(change)).toContain(expected);
  });

  it("shows the message", () => {
    expect(render({ message: "The proxy is shutting down." })).toContain("shutting down");
  });

  it("shows the login notice when the session ended", () => {
    expect(render({ status: "session-ended" }, true)).toContain("Not logged in?");
    expect(target.querySelector(".login a")?.getAttribute("href")).toBe("/login?next=/webclient/");
  });

  it("shows the login notice when reconnecting before any hello", () => {
    expect(render({ status: "reconnecting" }, false)).toContain("Not logged in?");
    expect(target.querySelector(".login a")?.textContent).toBe("Log in");
  });

  it("shows no login notice when reconnecting after a hello", () => {
    expect(render({ status: "reconnecting" }, true)).not.toContain("Not logged in?");
  });

  it("shows no login notice while open", () => {
    expect(render({ status: "open" }, true)).not.toContain("Not logged in?");
  });

  it("shows no link and no command when there is no login href", () => {
    const text = render({ status: "session-ended" }, true, null);
    expect(text).toContain("Not logged in?");
    expect(target.querySelector(".login a")).toBeNull();
    expect(text).not.toContain("#bp.core.web.login");
  });

  it("no longer tells the visitor to run a proxy command", () => {
    expect(render({ status: "session-ended" }, true)).not.toContain("#bp.core.web.login");
  });

  it("has a tooltip from the last close", () => {
    render({
      status: "open",
      lastClose: { at: 0, code: 1006, reason: "", wasClean: false, description: "Dropped." },
    });
    const title = target.querySelector(".status")?.getAttribute("title") ?? "";
    expect(title).toContain("1006");
    expect(title).toContain("Dropped.");
  });

  it("has no tooltip without a last close", () => {
    render({ status: "open" });
    expect(target.querySelector(".status")?.hasAttribute("title")).toBe(false);
  });
});

describe("StatusBar login expired", () => {
  function renderExpired(loginHref?: string): void {
    const state: ConnectionState = {
      status: "login-expired",
      message: "Your login has expired.",
      proxy: null,
      topics: [],
      topicHints: {},
      packages: [],
      retryInMs: null,
      viewOnly: false,
      lastClose: null,
    };
    app = mount(StatusBar, { target, props: { state, helloSeen: false, loginHref } });
    flushSync();
  }

  it("says the login expired and links to the login page", () => {
    renderExpired("/login?next=/webclient/");
    expect(target.textContent).toContain("Login expired");
    expect(target.querySelector("a")?.getAttribute("href")).toBe("/login?next=/webclient/");
  });

  it("shows no link without an address", () => {
    renderExpired();
    expect(target.querySelector("a")).toBeNull();
  });
});
