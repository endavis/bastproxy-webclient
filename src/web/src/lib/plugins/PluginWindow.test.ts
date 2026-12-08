import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RequestError } from "../protocol/connection";
import { onInputSent } from "../terminal/activity";
import { parsePluginState, type PluginState } from "./plugins";
import PluginHarness from "./testing/PluginHarness.svelte";

const rect = { x: 100, y: 100, width: 400, height: 300 };

const entry = (version = "1.0"): Record<string, unknown> => ({
  id: "a.web",
  name: "Web",
  short_name: "web",
  package: "plugins.core",
  version,
  purpose: "Serves the web client",
  can_reload: true,
  can_unload: false,
});

function snapshot(
  options: { version?: string; values?: Record<string, unknown>; loaded?: boolean } = {},
): PluginState {
  const parsed = parsePluginState({
    plugins: options.loaded === false ? [] : [entry(options.version)],
    settings: { "a.web": options.values ?? { port: 80, enabled: true } },
  });
  if (parsed === null) throw new Error("bad snapshot");
  return parsed;
}

const setting = (
  name: string,
  type: string,
  value: unknown,
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  name,
  type,
  value,
  default: value,
  help: `${name} help`,
  readonly: false,
  secret: false,
  ...extra,
});

const detail = (): Record<string, unknown> => ({
  plugin: "a.web",
  help: "How to use the web plugin",
  settings: [
    setting("port", "int", 80, { default: 8080 }),
    setting("enabled", "bool", true),
    setting("title", "str", "Hello", { default: "Hi" }),
    setting("accent", "color", "#112233", { default: "#000000" }),
    setting("tags", "list", ["a", "b"], { default: [] }),
    setting("fixed", "str", "locked", { readonly: true }),
    { name: "token", type: "str", help: "A token", readonly: false, secret: true },
  ],
  commands: [
    {
      name: "status",
      command: "#bp.a.web.status",
      group: "info",
      short_help: "Show status",
      description: "Show the full status",
      arguments: [],
    },
    {
      name: "kick",
      command: "#bp.a.web.kick",
      group: "info",
      short_help: "Kick a client",
      description: "Kick a client",
      arguments: [{ name: "client", help: "Which client", required: true }],
    },
    {
      name: "list",
      command: "#bp.a.web.list",
      group: "info",
      short_help: "List",
      description: "List",
      arguments: [{ name: "filter", help: "A filter", required: false }],
    },
  ],
});

let target: HTMLDivElement;
let app: { set: (next: PluginState | null) => void } | undefined;
const onclose = vi.fn();
const onmove = vi.fn();
const request = vi.fn();
const send = vi.fn();

async function settle(): Promise<void> {
  for (let round = 0; round < 6; round += 1) {
    await tick();
    flushSync();
  }
}

async function render(
  first: PluginState | null = snapshot(),
  extra: Record<string, unknown> = {},
): Promise<void> {
  app = mount(PluginHarness, {
    target,
    props: {
      first,
      plugin: "a.web",
      source: { request, send },
      rect,
      onmove,
      onclose,
      ...extra,
    },
  }) as unknown as typeof app;
  await settle();
}

function requestsOf(name: string): unknown[][] {
  return request.mock.calls.filter((args) => args[0] === name);
}

async function openTab(name: string): Promise<void> {
  const tab = [...target.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (node) => node.textContent.trim() === name,
  );
  if (!tab) throw new Error(`no tab ${name}`);
  tab.click();
  await settle();
}

function row(name: string): HTMLElement {
  const label = [...target.querySelectorAll<HTMLElement>(".setting .line > *")].find(
    (node) => node.textContent.trim() === name,
  );
  const found = label?.closest<HTMLElement>(".setting");
  if (!found) throw new Error(`no setting ${name}`);
  return found;
}

function control(name: string): HTMLInputElement {
  const found = row(name).querySelector("input");
  if (!found) throw new Error(`no control for ${name}`);
  return found;
}

function button(within: ParentNode, text: string): HTMLButtonElement {
  const found = [...within.querySelectorAll<HTMLButtonElement>("button")].find(
    (node) => node.textContent.trim() === text,
  );
  if (!found) throw new Error(`no button ${text}`);
  return found;
}

async function type(name: string, text: string): Promise<void> {
  const input = control(name);
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  button(row(name), "Set").click();
  await settle();
}

beforeEach(() => {
  request.mockReset().mockImplementation((name: string) => {
    if (name === "web.plugins.get") return Promise.resolve(detail());
    return Promise.reject(new Error(`unexpected ${name}`));
  });
  send.mockReset();
  onclose.mockReset();
  onmove.mockReset();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1000 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
});

describe("PluginWindow", () => {
  it("fetches the plugin on open and has Settings, Commands and Help tabs", async () => {
    await render();
    expect(requestsOf("web.plugins.get")).toEqual([["web.plugins.get", { plugin: "a.web" }]]);
    expect(target.querySelector("section")?.getAttribute("aria-label")).toBe("Web plugin");
    const tabs = [...target.querySelectorAll('[role="tab"]')].map((node) =>
      node.textContent.trim(),
    );
    expect(tabs).toEqual(["Settings", "Commands", "Help"]);
    expect(target.textContent).toContain("Serves the web client (version 1.0)");
  });

  it("leaves out the version when the plugin has none", async () => {
    await render(snapshot({ version: "" }));
    expect(target.textContent).toContain("Serves the web client");
    expect(target.textContent).not.toContain("(version");
  });

  it("waits for the first snapshot and then for the detail", async () => {
    await render(null);
    expect(target.textContent).toContain("Waiting for plugins");
    expect(request).not.toHaveBeenCalled();
    let release: (value: unknown) => void = () => undefined;
    request.mockReset().mockReturnValue(new Promise((resolve) => (release = resolve)));
    app?.set(snapshot());
    await settle();
    expect(target.textContent).toContain("Loading");
    release(detail());
    await settle();
    expect(row("port")).toBeDefined();
  });

  it("shows each setting with its value, type and help, the live value over the fetched one", async () => {
    await render(snapshot({ values: { port: 9000, enabled: false } }));
    expect(control("port").value).toBe("9000");
    expect(control("port").type).toBe("number");
    expect(row("port").textContent).toContain("int");
    expect(row("port").textContent).toContain("port help");
    expect(control("enabled").checked).toBe(false);
    expect(control("title").value).toBe("Hello");
    expect(control("accent").type).toBe("text");
  });

  describe("changing a setting", () => {
    it("sends a number as a string", async () => {
      await render();
      request.mockResolvedValueOnce({ value: 81, message: "port is now 81" });
      await type("port", "81");
      expect(requestsOf("web.plugins.set")).toEqual([
        ["web.plugins.set", { plugin: "a.web", setting: "port", value: "81" }],
      ]);
      expect(control("port").value).toBe("81");
      expect(row("port").querySelector('[role="status"]')?.textContent).toBe("port is now 81");
    });

    it("sends a text and a colour value", async () => {
      await render();
      request.mockResolvedValueOnce({ value: "Bye", message: "" });
      await type("title", "Bye");
      request.mockResolvedValueOnce({ value: "#ffffff", message: "" });
      await type("accent", "#ffffff");
      expect(requestsOf("web.plugins.set").map((args) => args[1])).toEqual([
        { plugin: "a.web", setting: "title", value: "Bye" },
        { plugin: "a.web", setting: "accent", value: "#ffffff" },
      ]);
    });

    it("sends the toggle of a bool as true or false", async () => {
      await render();
      request.mockResolvedValueOnce({ value: false, message: "enabled is off" });
      const box = control("enabled");
      box.checked = false;
      box.dispatchEvent(new Event("change", { bubbles: true }));
      await settle();
      expect(requestsOf("web.plugins.set")[0]?.[1]).toEqual({
        plugin: "a.web",
        setting: "enabled",
        value: "false",
      });
      expect(control("enabled").checked).toBe(false);
    });

    it("keeps Set off until the field changes", async () => {
      await render();
      expect(button(row("port"), "Set").disabled).toBe(true);
      const input = control("port");
      input.value = "5";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(button(row("port"), "Set").disabled).toBe(false);
    });

    it("restores the default with default true, and only where the value differs", async () => {
      await render();
      expect(button(row("enabled"), "Restore default").disabled).toBe(true);
      const restore = button(row("port"), "Restore default");
      expect(restore.disabled).toBe(false);
      request.mockResolvedValueOnce({ value: 8080, message: "port restored" });
      restore.click();
      await settle();
      expect(requestsOf("web.plugins.set")[0]?.[1]).toEqual({
        plugin: "a.web",
        setting: "port",
        default: true,
      });
      expect(control("port").value).toBe("8080");
      expect(button(row("port"), "Restore default").disabled).toBe(true);
    });

    it("shows the proxy's message when it refuses a value, and keeps what was typed", async () => {
      await render();
      request.mockRejectedValueOnce(new RequestError("invalid", "port must be 1 to 65535"));
      await type("port", "99999");
      expect(row("port").querySelector('[role="alert"]')?.textContent).toBe(
        "port must be 1 to 65535",
      );
      expect(control("port").value).toBe("99999");
    });

    it("maps a refusal that has no message of its own", async () => {
      await render();
      request.mockRejectedValueOnce(new RequestError("view_only", "m"));
      await type("title", "x");
      expect(row("title").querySelector('[role="alert"]')?.textContent).toContain("view only");
    });

    it("clears the refusal when the next change goes through", async () => {
      await render();
      request.mockRejectedValueOnce(new RequestError("invalid", "bad"));
      await type("port", "x");
      request.mockResolvedValueOnce({ value: 5, message: "" });
      await type("port", "5");
      expect(row("port").querySelector('[role="alert"]')).toBeNull();
    });

    it("disables every control and Run in a view-only session", async () => {
      await render(snapshot(), { viewOnly: true });
      for (const name of ["port", "enabled", "title", "accent"]) {
        expect(control(name).disabled).toBe(true);
      }
      expect(button(row("port"), "Set").disabled).toBe(true);
      expect(button(row("port"), "Restore default").disabled).toBe(true);
      await openTab("Commands");
      expect(button(target, "Run").disabled).toBe(true);
    });
  });

  it("shows a secret setting as not viewable, with no value and no controls", async () => {
    await render();
    const secret = row("token");
    expect(secret.textContent).toContain("not viewable");
    expect(secret.querySelector("input")).toBeNull();
    expect(secret.querySelector("button")).toBeNull();
  });

  it("shows a readonly setting and a list value as fields that cannot be changed", async () => {
    await render();
    expect(control("fixed").disabled).toBe(true);
    expect(button(row("fixed"), "Restore default").disabled).toBe(true);
    const list = control("tags");
    expect(list.readOnly).toBe(true);
    expect(list.value).toBe('["a","b"]');
    expect(row("tags").querySelector("form")).toBeNull();
    expect(button(row("tags"), "Restore default").disabled).toBe(false);
  });

  describe("following the topic", () => {
    it("shows a value another client changed", async () => {
      await render();
      app?.set(snapshot({ values: { port: 1234, enabled: true } }));
      await settle();
      expect(control("port").value).toBe("1234");
      expect(requestsOf("web.plugins.get")).toHaveLength(1);
    });

    it("says the plugin is not loaded when it disappears", async () => {
      await render();
      app?.set(snapshot({ loaded: false }));
      await settle();
      expect(target.textContent).toContain("This plugin is not loaded.");
      expect(target.querySelector(".setting")).toBeNull();
    });

    it("fetches again when the plugin returns, and when its version changes", async () => {
      await render();
      app?.set(snapshot({ loaded: false }));
      await settle();
      app?.set(snapshot());
      await settle();
      expect(requestsOf("web.plugins.get")).toHaveLength(2);
      app?.set(snapshot({ version: "2.0" }));
      await settle();
      expect(requestsOf("web.plugins.get")).toHaveLength(3);
      expect(target.textContent).toContain("version 2.0");
    });

    it("keeps the answer to a change until the next snapshot", async () => {
      await render();
      request.mockResolvedValueOnce({ value: 81, message: "" });
      await type("port", "81");
      expect(control("port").value).toBe("81");
      app?.set(snapshot({ values: { port: 81, enabled: true } }));
      await settle();
      expect(control("port").value).toBe("81");
    });
  });

  it("shows the proxy's refusal when the plugin cannot be fetched", async () => {
    request.mockReset().mockRejectedValue(new RequestError("unknown_plugin", "m"));
    await render();
    expect(target.querySelector('[role="alert"]')?.textContent).toBe("The plugin is not loaded.");
  });

  describe("Commands tab", () => {
    it("lists each command with its help and arguments", async () => {
      await render();
      await openTab("Commands");
      const text = target.textContent.replace(/\s+/g, " ");
      expect(text).toContain("#bp.a.web.status");
      expect(text).toContain("Show status");
      expect(text).toContain("Show the full status");
      expect(text).toContain("client (required) Which client");
      expect(text).toContain("filter (optional) A filter");
    });

    it("has Run only for a command with no required argument", async () => {
      await render();
      await openTab("Commands");
      const names = [...target.querySelectorAll("button")]
        .map((node) => node.getAttribute("aria-label"))
        .filter((label) => label?.startsWith("Run "));
      expect(names).toEqual(["Run #bp.a.web.status", "Run #bp.a.web.list"]);
    });

    it("sends the command as typed input and shows no result in the window", async () => {
      send.mockReturnValueOnce(true);
      await render();
      await openTab("Commands");
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.status"]')?.click();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith("#bp.a.web.status");
      expect(target.querySelector('[role="status"]')).toBeNull();
      expect(target.querySelector('[aria-label="Dismiss command result"]')).toBeNull();
    });

    it("tells the other result panels the user sent a command, as a typed line does", async () => {
      const seen = vi.fn();
      const stop = onInputSent(seen);
      send.mockReturnValueOnce(true);
      await render();
      await openTab("Commands");
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.status"]')?.click();
      await settle();
      expect(seen).toHaveBeenCalledOnce();
      stop();
    });

    it("does not clear other results when the line did not go out", async () => {
      const seen = vi.fn();
      const stop = onInputSent(seen);
      send.mockReturnValueOnce(false);
      await render();
      await openTab("Commands");
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.status"]')?.click();
      await settle();
      expect(seen).not.toHaveBeenCalled();
      stop();
    });

    it("has a note for a plugin with no commands", async () => {
      request
        .mockReset()
        .mockResolvedValue({ plugin: "a.web", help: "", settings: [], commands: [] });
      await render();
      expect(target.textContent).toContain("This plugin has no settings.");
      await openTab("Commands");
      expect(target.textContent).toContain("This plugin has no commands.");
    });
  });

  describe("Help tab", () => {
    it("shows the plugin's help text", async () => {
      await render();
      await openTab("Help");
      expect(target.querySelector("pre")?.textContent).toBe("How to use the web plugin");
    });

    it("says so when there is no help text", async () => {
      request
        .mockReset()
        .mockResolvedValue({ plugin: "a.web", help: "  ", settings: [], commands: [] });
      await render();
      await openTab("Help");
      expect(target.textContent).toContain("This plugin has no help text.");
    });
  });

  it("closes with the close button", async () => {
    await render();
    target.querySelector<HTMLButtonElement>('button[aria-label="Close Web plugin"]')?.click();
    await settle();
    expect(onclose).toHaveBeenCalled();
  });

  it("is named by the plugin id before it is listed", async () => {
    await render(snapshot({ loaded: false }));
    expect(target.querySelector("section")?.getAttribute("aria-label")).toBe("a.web plugin");
  });
});
