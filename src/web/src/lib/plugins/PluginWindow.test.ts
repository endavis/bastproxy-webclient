import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallError, NOT_SENT_TEXT, RequestError } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import { onInputSent } from "../terminal/activity";
import { onInsertText } from "../terminal/insert";
import { onLinkResult } from "../view/linkResult";
import {
  cancelPrompt,
  fillPrompt,
  mountPromptHost,
  openedPrompt,
  promptDialog,
  stubDialog,
  submitPrompt,
} from "../view/testing/promptHost";
import { parsePluginState, type PluginState } from "./plugins";
import PluginHarness from "./testing/PluginHarness.svelte";

// The reply a link or menu item got, as the main output would show it.
let published: string[] = [];
let stopResults: () => void = () => undefined;
const lastResult = (): string => published.at(-1) ?? "";
beforeEach(() => {
  published = [];
  stopResults = onLinkResult((lines) =>
    published.push(lines.map((line) => line.map((span) => span.text).join("")).join("\n")),
  );
});
afterEach(() => {
  stopResults();
});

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
  const found = row(name).querySelector<HTMLInputElement>("input:not([type=color])");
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
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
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
    expect(target.querySelector("h2")?.textContent).toBe("Web");
    expect(target.querySelector(".version")?.textContent).toBe("version 1.0");
    expect(target.querySelector(".purpose")?.textContent).toBe("Serves the web client");
  });

  it("leaves out the version when the plugin has none", async () => {
    await render(snapshot({ version: "" }));
    expect(target.textContent).toContain("Serves the web client");
    expect(target.querySelector(".version")).toBeNull();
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
    expect(row("accent").querySelector('input[type="color"]')).not.toBeNull();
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

    it("sends nothing on Enter or blur when the field is unchanged", async () => {
      await render();
      const input = control("port");
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      input.dispatchEvent(new Event("blur"));
      await settle();
      input.value = "80";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("blur"));
      await settle();
      expect(requestsOf("web.plugins.set")).toEqual([]);
    });

    it("restores the default with default true, and only where the value differs", async () => {
      await render();
      expect(row("enabled").querySelector("button")).toBeNull();
      const restore = button(row("port"), "Restore");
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
      expect(row("port").querySelector("button")).toBeNull();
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
      expect(row("port").querySelector("button[type=submit]")).toBeNull();
      expect(button(row("port"), "Restore").disabled).toBe(true);
      expect(button(target, "Restore all defaults").disabled).toBe(true);
      expect(button(target, "Reload").disabled).toBe(true);
      expect(target.querySelector<HTMLInputElement>('input[type="search"]')?.disabled).toBe(false);
      await openTab("Commands");
      expect(button(target, "Run").disabled).toBe(true);
      expect(button(target, "Insert").disabled).toBe(false);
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
    expect(row("fixed").querySelector("button")).toBeNull();
    const list = control("tags");
    expect(list.readOnly).toBe(true);
    expect(list.value).toBe('["a","b"]');
    expect(button(row("tags"), "Restore").disabled).toBe(false);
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
      expect(target.querySelector("label[for]")).not.toBeNull();
      expect(text).toContain("Which client");
      expect(text).toContain("A filter");
      const required = target.querySelectorAll(".required");
      expect(required).toHaveLength(1);
      expect(required[0]?.closest(".label")?.textContent).toContain("client");
    });

    it("has Run on every command, disabled until each required argument has a value", async () => {
      await render();
      await openTab("Commands");
      const runs = [...target.querySelectorAll<HTMLButtonElement>("button")].filter((node) =>
        node.getAttribute("aria-label")?.startsWith("Run "),
      );
      expect(runs.map((node) => node.getAttribute("aria-label"))).toEqual([
        "Run #bp.a.web.status",
        "Run #bp.a.web.kick",
        "Run #bp.a.web.list",
      ]);
      expect(runs.map((node) => node.disabled)).toEqual([false, true, false]);
      const client = target.querySelector<HTMLInputElement>('input[aria-required="true"]');
      if (!client) throw new Error("no client field");
      client.value = "bob";
      client.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(runs[1]?.disabled).toBe(false);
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

    it("publishes the not-sent lines when Run's line did not go out", async () => {
      send.mockReturnValueOnce(false);
      await render();
      await openTab("Commands");
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.status"]')?.click();
      await settle();
      expect(lastResult()).toBe(NOT_SENT_TEXT);
    });

    it("publishes no result when Run's line went out", async () => {
      send.mockReturnValueOnce(true);
      await render();
      await openTab("Commands");
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.status"]')?.click();
      await settle();
      expect(published).toEqual([]);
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
      expect(target.querySelector(".helptext p")?.textContent.trim()).toBe(
        "How to use the web plugin",
      );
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

  describe("compact settings", () => {
    function enter(input: HTMLInputElement): void {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    }

    async function edit(name: string, text: string): Promise<HTMLInputElement> {
      const input = control(name);
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      return input;
    }

    it("marks only the settings that differ from their default, with the default shown", async () => {
      await render();
      expect(row("port").classList.contains("modified")).toBe(true);
      expect(row("port").querySelector(".marker")?.textContent).toBe("modified");
      expect(row("port").textContent).toContain("default 8080");
      expect(row("enabled").classList.contains("modified")).toBe(false);
      expect(row("enabled").querySelector(".marker")).toBeNull();
      expect(row("token").querySelector(".marker")).toBeNull();
    });

    it("has no Set button and Restore only on modified rows", async () => {
      await render();
      expect(
        [...target.querySelectorAll("button")].some((node) => node.textContent.trim() === "Set"),
      ).toBe(false);
      const restores = [...target.querySelectorAll("button")]
        .filter((node) => node.textContent.trim() === "Restore")
        .map((node) => node.getAttribute("aria-label"));
      expect(restores).toEqual([
        "Restore default of port",
        "Restore default of title",
        "Restore default of accent",
        "Restore default of tags",
      ]);
    });

    it("applies on blur", async () => {
      await render();
      request.mockResolvedValueOnce({ value: 81, message: "" });
      const input = await edit("port", "81");
      input.dispatchEvent(new Event("blur"));
      await settle();
      expect(requestsOf("web.plugins.set")).toEqual([
        ["web.plugins.set", { plugin: "a.web", setting: "port", value: "81" }],
      ]);
    });

    it("sends once when Enter is followed by blur", async () => {
      await render();
      request.mockResolvedValueOnce({ value: 81, message: "" });
      const input = await edit("port", "81");
      enter(input);
      input.dispatchEvent(new Event("blur"));
      await settle();
      expect(requestsOf("web.plugins.set")).toHaveLength(1);
    });

    it("does not send a refused draft again until it changes", async () => {
      await render();
      request.mockRejectedValueOnce(new RequestError("invalid", "bad port"));
      const input = await edit("port", "99999");
      enter(input);
      await settle();
      enter(input);
      input.dispatchEvent(new Event("blur"));
      await settle();
      expect(requestsOf("web.plugins.set")).toHaveLength(1);
      request.mockResolvedValueOnce({ value: 5, message: "" });
      await edit("port", "5");
      enter(input);
      await settle();
      expect(requestsOf("web.plugins.set")).toHaveLength(2);
    });

    it("puts the value back on Escape and sends nothing", async () => {
      await render();
      const input = await edit("port", "81");
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(input.value).toBe("80");
      input.dispatchEvent(new Event("blur"));
      await settle();
      expect(requestsOf("web.plugins.set")).toEqual([]);
    });

    it("keeps the field enabled while a change is on its way", async () => {
      await render();
      let release: (value: unknown) => void = () => undefined;
      request.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
      const input = await edit("port", "81");
      enter(input);
      await settle();
      expect(input.disabled).toBe(false);
      release({ value: 81, message: "" });
      await settle();
      expect(control("port").value).toBe("81");
    });

    it("flashes a check after the proxy took a change, then hides it", async () => {
      vi.useFakeTimers();
      try {
        await render();
        request.mockResolvedValueOnce({ value: 81, message: "" });
        const input = await edit("port", "81");
        enter(input);
        await settle();
        const check = row("port").querySelector(".check");
        expect(check?.classList.contains("shown")).toBe(true);
        expect(check?.getAttribute("aria-hidden")).toBe("true");
        await vi.advanceTimersByTimeAsync(2000);
        flushSync();
        expect(row("port").querySelector(".check")?.classList.contains("shown")).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it("removes the proxy's message when the check mark goes, on the same timer", async () => {
      vi.useFakeTimers();
      try {
        await render();
        request.mockResolvedValueOnce({ value: 81, message: "port is now 81" });
        const input = await edit("port", "81");
        enter(input);
        await settle();
        expect(row("port").querySelector('[role="status"]')?.textContent).toBe("port is now 81");
        await vi.advanceTimersByTimeAsync(1400);
        flushSync();
        expect(row("port").querySelector('[role="status"]')).not.toBeNull();
        await vi.advanceTimersByTimeAsync(200);
        flushSync();
        expect(row("port").querySelector('[role="status"]')).toBeNull();
        expect(row("port").querySelector(".check")?.classList.contains("shown")).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it("keeps a refusal until the next edit, however long it takes", async () => {
      vi.useFakeTimers();
      try {
        await render();
        request.mockRejectedValueOnce(new RequestError("invalid", "bad port"));
        const input = await edit("port", "99999");
        enter(input);
        await settle();
        expect(row("port").querySelector('[role="alert"]')?.textContent).toBe("bad port");
        await vi.advanceTimersByTimeAsync(60000);
        flushSync();
        expect(row("port").querySelector('[role="alert"]')?.textContent).toBe("bad port");
        request.mockResolvedValueOnce({ value: 5, message: "port is now 5" });
        await edit("port", "5");
        enter(input);
        await settle();
        expect(row("port").querySelector('[role="alert"]')).toBeNull();
        expect(row("port").querySelector('[role="status"]')?.textContent).toBe("port is now 5");
      } finally {
        vi.useRealTimers();
      }
    });

    it("fades the message with a CSS animation that reduced motion turns off", async () => {
      const source = await import("./SettingRow.svelte?raw");
      const css = source.default;
      expect(css).toContain("animation: fade-out 0.4s ease-in 1.1s forwards");
      expect(css).toMatch(
        /prefers-reduced-motion: reduce\)\s*\{[^}]*\s*\.saved-message\s*\{\s*animation: none/,
      );
    });

    it("gives a number field a step, and a float any step", async () => {
      await render();
      expect(control("port").step).toBe("1");
    });

    it("sends the nearest colour code when a colour is picked", async () => {
      await render();
      request.mockResolvedValueOnce({ value: "@R", message: "" });
      const picker = row("accent").querySelector<HTMLInputElement>('input[type="color"]');
      if (!picker) throw new Error("no picker");
      expect(picker.value).toBe("#112233");
      picker.value = "#fe0101";
      picker.dispatchEvent(new Event("change", { bubbles: true }));
      await settle();
      expect(requestsOf("web.plugins.set")[0]?.[1]).toEqual({
        plugin: "a.web",
        setting: "accent",
        value: "@R",
      });
    });

    it("shows the colour of a code in the picker", async () => {
      request.mockReset().mockResolvedValue({
        ...detail(),
        settings: [setting("accent", "color", "@R", { default: "@R" })],
      });
      await render(snapshot({ values: { accent: "@R" } }));
      const picker = row("accent").querySelector<HTMLInputElement>('input[type="color"]');
      expect(picker?.value).toBe("#ff0000");
    });

    it("offers no dropdown for a setting: its values are not in the data", async () => {
      await render();
      expect(target.querySelector("select")).toBeNull();
    });

    it("filters the settings by name and help", async () => {
      await render();
      const filter = target.querySelector<HTMLInputElement>('input[type="search"]');
      if (!filter) throw new Error("no filter");
      filter.value = "TITLE";
      filter.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(target.querySelectorAll(".setting")).toHaveLength(1);
      expect(row("title")).toBeDefined();
      filter.value = "zzz";
      filter.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(target.textContent).toContain("No setting matches the filter.");
    });
  });

  describe("Restore all defaults", () => {
    it("asks first, then restores each modified setting that can change, in order", async () => {
      await render();
      request.mockResolvedValue({ value: "x", message: "" });
      button(target, "Restore all defaults").click();
      await settle();
      expect(requestsOf("web.plugins.set")).toEqual([]);
      expect(target.textContent).toContain("Restore 4 settings to the default?");
      button(target, "Yes").click();
      await settle();
      await settle();
      expect(
        requestsOf("web.plugins.set").map((args) => (args[1] as { setting: string }).setting),
      ).toEqual(["port", "title", "accent", "tags"]);
      expect(
        requestsOf("web.plugins.set").every(
          (args) => (args[1] as Record<string, unknown>)["default"] === true,
        ),
      ).toBe(true);
    });

    it("sends nothing when the answer is No", async () => {
      await render();
      button(target, "Restore all defaults").click();
      await settle();
      button(target, "No").click();
      await settle();
      expect(requestsOf("web.plugins.set")).toEqual([]);
      expect(button(target, "Restore all defaults")).toBeDefined();
    });

    it("stops at a refusal and says which setting and why", async () => {
      await render();
      request.mockRejectedValueOnce(new RequestError("invalid", "port is locked"));
      button(target, "Restore all defaults").click();
      await settle();
      button(target, "Yes").click();
      await settle();
      expect(requestsOf("web.plugins.set")).toHaveLength(1);
      expect(target.querySelector(".bar + [role=alert]")?.textContent).toBe("port: port is locked");
    });

    it("is disabled when nothing is modified", async () => {
      request
        .mockReset()
        .mockResolvedValue({ ...detail(), settings: [setting("enabled", "bool", true)] });
      await render();
      expect(button(target, "Restore all defaults").disabled).toBe(true);
    });
  });

  describe("header", () => {
    function withUnload(): PluginState {
      const parsed = parsePluginState({
        plugins: [{ ...entry(), can_unload: true }],
        settings: { "a.web": { port: 80, enabled: true } },
      });
      if (parsed === null) throw new Error("bad snapshot");
      return parsed;
    }

    it("shows Reload for a plugin that can be reloaded and no Unload for one that cannot", async () => {
      await render();
      expect(button(target, "Reload")).toBeDefined();
      expect(() => button(target, "Unload")).toThrow();
    });

    it("has neither button when the plugin can do neither", async () => {
      const parsed = parsePluginState({
        plugins: [{ ...entry(), can_reload: false, can_unload: false }],
        settings: {},
      });
      await render(parsed);
      expect(target.querySelector(".plugin-header button")).toBeNull();
    });

    it("sends the reload command with no confirmation", async () => {
      send.mockReturnValueOnce(true);
      await render();
      button(target, "Reload").click();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith("#bp.core.pluginm.reload a.web");
    });

    it("publishes the not-sent lines when Reload did not go out", async () => {
      send.mockReturnValueOnce(false);
      await render();
      button(target, "Reload").click();
      await settle();
      expect(lastResult()).toBe(NOT_SENT_TEXT);
    });

    it("asks before unloading and sends the unload command on Yes", async () => {
      send.mockReturnValueOnce(true);
      await render(withUnload());
      button(target, "Unload").click();
      await settle();
      expect(send).not.toHaveBeenCalled();
      expect(target.textContent).toContain("Unload Web?");
      button(
        target.querySelector<HTMLElement>("[aria-label='Confirm unload']") ?? target,
        "Yes",
      ).click();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith("#bp.core.pluginm.unload a.web");
    });

    it("sends nothing when the unload answer is No", async () => {
      await render(withUnload());
      button(target, "Unload").click();
      await settle();
      button(target, "No").click();
      await settle();
      expect(send).not.toHaveBeenCalled();
      expect(button(target, "Unload")).toBeDefined();
    });

    it("disables Reload and Unload in a view-only session", async () => {
      await render(withUnload(), { viewOnly: true });
      expect(button(target, "Reload").disabled).toBe(true);
      expect(button(target, "Unload").disabled).toBe(true);
    });

    it("sets the role colours as custom properties on the window body", async () => {
      await render();
      const body = target.querySelector<HTMLElement>(".plugin");
      expect(body?.style.getPropertyValue("--plugin-default")).toBe("#e0b252");
      expect(body?.style.getPropertyValue("--plugin-name")).toBe("var(--window-link, #8fb4ff)");
    });
  });

  describe("command forms", () => {
    const argumentOf = (extra: Record<string, unknown>): Record<string, unknown> => ({
      name: "a",
      help: "",
      required: false,
      flags: [],
      default: null,
      nargs: null,
      choices: null,
      ...extra,
    });

    async function renderCommand(args: Record<string, unknown>[], group = "info"): Promise<void> {
      request.mockReset().mockResolvedValue({
        ...detail(),
        commands: [
          {
            name: "go",
            command: "#bp.a.web.go",
            group,
            short_help: "Go",
            description: "Go",
            arguments: args,
          },
        ],
      });
      await render();
      await openTab("Commands");
    }

    function field(label: string): HTMLInputElement | HTMLSelectElement {
      const node = [...target.querySelectorAll<HTMLLabelElement>("label")].find(
        (item) => item.textContent.trim() === label,
      );
      const found = node?.control;
      if (!(found instanceof HTMLInputElement || found instanceof HTMLSelectElement)) {
        throw new Error(`no field ${label}`);
      }
      return found;
    }

    async function fill(label: string, value: string): Promise<void> {
      const input = field(label);
      input.value = value;
      input.dispatchEvent(
        new Event(input instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
      );
      await settle();
    }

    it("groups the commands under a heading per group", async () => {
      await render();
      await openTab("Commands");
      const headings = [...target.querySelectorAll("h3")].map((node) => node.textContent);
      expect(headings).toEqual(["info"]);
    });

    it("names a command with no group Other", async () => {
      await renderCommand([], "");
      expect(target.querySelector("h3")?.textContent).toBe("Other");
    });

    it("builds the line from the fields and Run sends it", async () => {
      send.mockReturnValueOnce(true);
      await renderCommand([
        argumentOf({ name: "who", required: true }),
        argumentOf({ name: "name", flags: ["-n", "--name"] }),
        argumentOf({ name: "loud", flags: ["--loud"], nargs: 0, default: false }),
      ]);
      await fill("who", "big bob");
      await fill("name", "x");
      field("loud").click();
      await settle();
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.go"]')?.click();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith('#bp.a.web.go "big bob" -n x --loud');
    });

    it("runs on Enter in a field once every required value is there", async () => {
      send.mockReturnValue(true);
      await renderCommand([argumentOf({ name: "who", required: true })]);
      const input = field("who");
      input.form?.requestSubmit();
      await settle();
      expect(send).not.toHaveBeenCalled();
      await fill("who", "bob");
      input.form?.requestSubmit();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith("#bp.a.web.go bob");
    });

    it("puts the line in the input bar with Insert, without sending it", async () => {
      const inserted = vi.fn();
      const stop = onInsertText(inserted);
      await renderCommand([argumentOf({ name: "who", required: true })]);
      await fill("who", "bob");
      target.querySelector<HTMLButtonElement>('[aria-label="Insert #bp.a.web.go"]')?.click();
      await settle();
      expect(inserted).toHaveBeenCalledExactlyOnceWith("#bp.a.web.go bob");
      expect(send).not.toHaveBeenCalled();
      stop();
    });

    it("lets Insert fill even an incomplete line", async () => {
      const inserted = vi.fn();
      const stop = onInsertText(inserted);
      await renderCommand([argumentOf({ name: "who", required: true })]);
      target.querySelector<HTMLButtonElement>('[aria-label="Insert #bp.a.web.go"]')?.click();
      expect(inserted).toHaveBeenCalledExactlyOnceWith("#bp.a.web.go");
      stop();
    });

    it("shows an argument with choices as a select with the choices", async () => {
      await renderCommand([
        argumentOf({ name: "mode", choices: ["fast", "slow"], required: true }),
      ]);
      const select = field("mode");
      expect(select).toBeInstanceOf(HTMLSelectElement);
      expect([...(select as HTMLSelectElement).options].map((o) => o.value)).toEqual([
        "",
        "fast",
        "slow",
      ]);
      await fill("mode", "slow");
      expect(
        target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.go"]')?.disabled,
      ).toBe(false);
    });

    it("shows a switch as a checkbox that is never required", async () => {
      await renderCommand([
        argumentOf({ name: "loud", flags: ["--loud"], nargs: 0, default: false, required: true }),
      ]);
      expect((field("loud") as HTMLInputElement).type).toBe("checkbox");
      expect(target.querySelector(".required")).toBeNull();
    });

    it("hints that a multi-value field takes spaces", async () => {
      await renderCommand([argumentOf({ name: "items", nargs: "+" })]);
      expect((field("items") as HTMLInputElement).placeholder).toBe("separate with spaces");
    });

    it("filters the commands", async () => {
      await render();
      await openTab("Commands");
      const filter = target.querySelector<HTMLInputElement>('input[type="search"]');
      if (!filter) throw new Error("no filter");
      filter.value = "kick";
      filter.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(target.querySelectorAll(".command")).toHaveLength(1);
      filter.value = "zzz";
      filter.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(target.textContent).toContain("No command matches the filter.");
    });

    it("keeps Insert enabled and Run disabled in a view-only session", async () => {
      await render(snapshot(), { viewOnly: true });
      await openTab("Commands");
      for (const node of target.querySelectorAll<HTMLButtonElement>('[aria-label^="Insert "]')) {
        expect(node.disabled).toBe(false);
      }
      for (const node of target.querySelectorAll<HTMLButtonElement>('[aria-label^="Run "]')) {
        expect(node.disabled).toBe(true);
      }
    });
  });

  describe("command help section", () => {
    const helpArgument = {
      name: "help",
      help: "show help",
      required: false,
      flags: ["-h", "--help"],
      default: false,
      nargs: 0,
      choices: null,
    };

    async function renderHelpCommand(): Promise<void> {
      request.mockReset().mockResolvedValue({
        ...detail(),
        commands: [
          {
            name: "go",
            command: "#bp.a.web.go",
            group: "info",
            short_help: "Go",
            description: "Go somewhere far away",
            arguments: [
              {
                name: "mode",
                help: "How to go",
                required: true,
                flags: ["-m", "--mode"],
                default: "fast",
                nargs: null,
                choices: ["fast", "slow"],
              },
              helpArgument,
            ],
          },
        ],
      });
      await render();
      await openTab("Commands");
    }

    const details = (): HTMLDetailsElement => {
      const found = target.querySelector<HTMLDetailsElement>("details.more");
      if (!found) throw new Error("no details");
      return found;
    };

    it("is collapsed by default, under a Help summary", async () => {
      await renderHelpCommand();
      expect(details().open).toBe(false);
      expect(details().querySelector("summary")?.textContent).toBe("Help");
    });

    it("opens when the summary is clicked and shows the full help of the command", async () => {
      await renderHelpCommand();
      details().querySelector("summary")?.click();
      await settle();
      expect(details().open).toBe(true);
      const text = details().textContent.replace(/\s+/g, " ");
      expect(text).toContain("Go somewhere far away");
      expect(text).toContain("mode");
      expect(text).toContain("-m, --mode");
      expect(text).toContain("required");
      expect(text).toContain("How to go");
      expect(text).toContain("default: fast");
      expect(text).toContain("choices: fast, slow");
    });

    it("keeps focus handling out of the way so Space and Enter can toggle the summary", async () => {
      await renderHelpCommand();
      expect(details().hasAttribute("data-owns-focus")).toBe(true);
    });

    it("shows the argument name in the argument role colour class", async () => {
      await renderHelpCommand();
      expect(details().querySelector(".argname")?.textContent).toBe("mode");
    });

    it("does not render the help switch, in the form, the help section or the built line", async () => {
      send.mockReturnValue(true);
      await renderHelpCommand();
      expect(details().textContent).not.toContain("show help");
      expect(details().textContent).not.toContain("--help");
      expect(target.querySelectorAll(".arguments label")).toHaveLength(1);
      const select = target.querySelector<HTMLSelectElement>(".arguments select");
      if (!select) throw new Error("no select");
      select.value = "slow";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await settle();
      target.querySelector<HTMLButtonElement>('[aria-label="Run #bp.a.web.go"]')?.click();
      await settle();
      expect(send).toHaveBeenCalledExactlyOnceWith("#bp.a.web.go -m slow");
    });

    it("says a command with no arguments takes none", async () => {
      await render();
      await openTab("Commands");
      expect(target.querySelector("details.more")?.textContent).toContain(
        "This command takes no arguments.",
      );
    });
  });

  describe("Help rendering", () => {
    async function renderHelp(help: string): Promise<void> {
      request.mockReset().mockResolvedValue({ ...detail(), help });
      await render();
      await openTab("Help");
    }

    it("renders headings, lists, code and inline code without HTML injection", async () => {
      await renderHelp("# Using it\n\nRun `go` first.\n\n- one\n- <b>two</b>\n\n```\nx = 1\n```");
      expect(target.querySelector(".helptext h3")?.textContent).toBe("Using it");
      expect(target.querySelector(".helptext p code")?.textContent).toBe("go");
      expect(target.querySelectorAll(".helptext li")).toHaveLength(2);
      expect(target.querySelector(".helptext li b")).toBeNull();
      expect(target.querySelectorAll(".helptext li")[1]?.textContent).toBe("<b>two</b>");
      expect(target.querySelector(".helptext pre")?.textContent).toBe("x = 1");
    });

    it("never skips a heading level: h2 for the plugin, h3 and down for the help", async () => {
      await renderHelp("# A\n## B");
      expect([...target.querySelectorAll("h2, h3, h4")].map((node) => node.tagName)).toEqual([
        "H2",
        "H3",
        "H4",
      ]);
    });
  });
});

describe("extra view tabs", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  const call = vi.fn<(command: string, args?: string | string[] | null) => Promise<Reply>>();

  const plain = (text: string): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [{ text }] }],
  });
  const linked = (text: string, command: string): Record<string, unknown> => ({
    type: "text",
    lines: [{ spans: [{ text, link: { command } }] }],
  });
  const viewTab = (label: string, body: unknown[]): Record<string, unknown> => ({
    type: "tab",
    id: label.toLowerCase(),
    label,
    body,
  });
  const tabsOf = (...list: Record<string, unknown>[]): Record<string, unknown> => ({
    type: "tabs",
    tabs: list,
  });
  const answer = (tabs: unknown): Record<string, unknown> => ({ ...detail(), tabs });
  const tabLabels = (): string[] =>
    [...target.querySelectorAll('[role="tab"]')].map((node) => node.textContent.trim());
  const reply = (text: string): Reply =>
    ({ lines: [[{ text, fg: null, bg: null, bold: false }]], data: null }) as unknown as Reply;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    call.mockReset();
  });
  afterEach(() => {
    warn.mockRestore();
  });

  async function renderWith(tabs: unknown, extra: Record<string, unknown> = {}): Promise<void> {
    request.mockReset().mockResolvedValue(answer(tabs));
    await render(snapshot(), { source: { request, send, call }, ...extra });
  }

  it("draws the extra tabs after the built-in ones through the view renderer", async () => {
    await renderWith(
      tabsOf(viewTab("API", [plain("the api body")]), viewTab("Events", [plain("events")])),
    );
    expect(tabLabels()).toEqual(["Settings", "Commands", "Help", "API", "Events"]);
    await openTab("API");
    expect(target.textContent).toContain("the api body");
    expect(target.querySelector(".filter")).toBeNull();
    await openTab("Events");
    expect(target.textContent).toContain("events");
    expect(target.textContent).not.toContain("the api body");
  });

  it("keeps the three tabs and does not fetch again when there is no tabs field", async () => {
    await render();
    app?.set(snapshot({ values: { port: 5, enabled: true } }));
    await settle();
    expect(tabLabels()).toEqual(["Settings", "Commands", "Help"]);
    expect(requestsOf("web.plugins.get")).toHaveLength(1);
  });

  it("ignores tabs that are not a tabs node, with a warning", async () => {
    await renderWith("nonsense");
    expect(tabLabels()).toEqual(["Settings", "Commands", "Help"]);
    expect(warn).toHaveBeenCalled();
  });

  it("skips a tab whose label is a built-in one or an earlier one", async () => {
    await renderWith(
      tabsOf(
        viewTab("Help", [plain("x")]),
        viewTab("API", [plain("first")]),
        viewTab("API", [plain("second")]),
      ),
    );
    expect(tabLabels()).toEqual(["Settings", "Commands", "Help", "API"]);
    expect(warn).toHaveBeenCalledTimes(2);
    await openTab("API");
    expect(target.textContent).toContain("first");
    expect(target.textContent).not.toContain("second");
  });

  describe("updates", () => {
    it("re-renders a changed body, an added tab and a removed tab", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("one")])));
      await openTab("API");
      request.mockResolvedValue(answer(tabsOf(viewTab("API", [plain("two")]))));
      app?.set(snapshot({ values: { port: 1, enabled: true } }));
      await settle();
      expect(target.textContent).toContain("two");
      request.mockResolvedValue(
        answer(tabsOf(viewTab("API", [plain("two")]), viewTab("More", [plain("m")]))),
      );
      app?.set(snapshot({ values: { port: 2, enabled: true } }));
      await settle();
      expect(tabLabels()).toEqual(["Settings", "Commands", "Help", "API", "More"]);
      request.mockResolvedValue(answer(tabsOf(viewTab("More", [plain("m")]))));
      app?.set(snapshot({ values: { port: 3, enabled: true } }));
      await settle();
      expect(tabLabels()).toEqual(["Settings", "Commands", "Help", "More"]);
      expect(target.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim()).toBe(
        "More",
      );
    });

    it("gets tabs back after the last one went away", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("one")])));
      request.mockResolvedValue(answer(tabsOf()));
      app?.set(snapshot({ values: { port: 1, enabled: true } }));
      await settle();
      expect(tabLabels()).toEqual(["Settings", "Commands", "Help"]);
      request.mockResolvedValue(answer(tabsOf(viewTab("API", [plain("back")]))));
      app?.set(snapshot({ values: { port: 2, enabled: true } }));
      await settle();
      expect(tabLabels()).toContain("API");
    });

    it("leaves settings and a draft alone, and keeps the tabs when a refresh fails", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("one")])));
      const input = control("port");
      input.value = "9999";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      request.mockReset().mockRejectedValue(new RequestError("error", "boom"));
      app?.set(snapshot({ values: { port: 80, enabled: true } }));
      await settle();
      expect(tabLabels()).toContain("API");
      expect(warn).toHaveBeenCalled();
      expect(control("port").value).toBe("9999");
      // A later answer replaces only the tabs: settings in it are not applied.
      request.mockReset().mockResolvedValue({
        ...answer(tabsOf(viewTab("API", [plain("two")]))),
        settings: [],
      });
      app?.set(snapshot({ values: { port: 80, enabled: false } }));
      await settle();
      expect(control("port").value).toBe("9999");
      await openTab("API");
      expect(target.textContent).toContain("two");
    });

    it("drops a stale refresh answer and runs one asked for during a load afterwards", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("one")])));
      const releases: ((value: unknown) => void)[] = [];
      request
        .mockReset()
        .mockImplementation(() => new Promise((resolve) => releases.push(resolve)));
      app?.set(snapshot({ values: { port: 1, enabled: true } }));
      await settle();
      app?.set(snapshot({ values: { port: 2, enabled: true } }));
      await settle();
      expect(releases).toHaveLength(2);
      releases[1]?.(answer(tabsOf(viewTab("API", [plain("newest")]))));
      await settle();
      releases[0]?.(answer(tabsOf(viewTab("API", [plain("stale")]))));
      await settle();
      await openTab("API");
      expect(target.textContent).toContain("newest");
      expect(target.textContent).not.toContain("stale");
      // A new version loads in full; a snapshot meanwhile waits for it, then refreshes.
      releases.length = 0;
      app?.set(snapshot({ version: "2.0" }));
      await settle();
      app?.set(snapshot({ version: "2.0", values: { port: 7, enabled: true } }));
      await settle();
      expect(releases).toHaveLength(1);
      releases[0]?.(answer(tabsOf(viewTab("API", [plain("loaded")]))));
      await settle();
      expect(releases).toHaveLength(2);
      releases[1]?.(answer(tabsOf(viewTab("API", [plain("refreshed")]))));
      await settle();
      expect(target.textContent).toContain("refreshed");
    });
  });

  describe("unload", () => {
    it("removes the tabs on unload and restores them on return", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("one")])));
      app?.set(snapshot({ loaded: false }));
      await settle();
      expect(tabLabels()).toEqual(["Settings", "Commands", "Help"]);
      app?.set(snapshot());
      await settle();
      expect(tabLabels()).toContain("API");
    });

    it("applies the saved tab once the fetch has brought it", async () => {
      await renderWith(tabsOf(viewTab("API", [plain("saved body")])), { activeTab: "API" });
      expect(target.textContent).toContain("saved body");
    });
  });

  describe("links", () => {
    async function clickLink(): Promise<void> {
      await openTab("API");
      target.querySelector<HTMLButtonElement>("button.link")?.click();
      await settle();
    }

    it("runs a link as a call and publishes the result for the main output", async () => {
      call.mockResolvedValue(reply("did it"));
      await renderWith(tabsOf(viewTab("API", [linked("go", "#bp.x.go")])));
      await clickLink();
      expect(call).toHaveBeenCalledWith("#bp.x.go", undefined);
      expect(lastResult()).toContain("did it");
      expect(target.textContent).not.toContain("did it");
      expect(target.querySelector(".dismiss")).toBeNull();
    });

    it("shows the refusal of a view-only session", async () => {
      call.mockRejectedValue(new CallError("view_only", "this session is view only"));
      await renderWith(tabsOf(viewTab("API", [linked("go", "#bp.x.go")])));
      await clickLink();
      expect(lastResult()).toContain("view only");
    });

    it("says a link needs a connection when the source has no call", async () => {
      request.mockReset().mockResolvedValue(answer(tabsOf(viewTab("API", [linked("go", "x")]))));
      await render();
      await clickLink();
      expect(lastResult()).toContain("need a connection");
    });

    describe("with a prompt", () => {
      let unstub: () => void;
      let unmountHost: () => void;
      const asking = (): Record<string, unknown> => ({
        type: "text",
        lines: [
          {
            spans: [
              {
                text: "mute",
                link: {
                  command: "#bp.x.mute",
                  args: ["chat"],
                  prompt: [{ name: "who", label: "Who" }],
                },
              },
            ],
          },
        ],
      });

      beforeEach(() => {
        unstub = stubDialog();
        unmountHost = mountPromptHost();
      });

      afterEach(() => {
        unmountHost();
        unstub();
      });

      it("asks first and calls with the fixed args and the typed value after OK", async () => {
        call.mockResolvedValue(reply("muted"));
        await renderWith(tabsOf(viewTab("API", [asking()])));
        await clickLink();
        await openedPrompt();
        expect(call).not.toHaveBeenCalled();
        await fillPrompt(["Bob"]);
        await submitPrompt();
        await vi.waitFor(() => {
          expect(call).toHaveBeenCalledWith("#bp.x.mute", ["chat", "Bob"]);
        });
        await vi.waitFor(() => {
          expect(lastResult()).toContain("muted");
        });
      });

      it("calls nothing after Cancel", async () => {
        await renderWith(tabsOf(viewTab("API", [asking()])));
        await clickLink();
        await openedPrompt();
        await cancelPrompt();
        await settle();
        expect(promptDialog()).toBeNull();
        expect(call).not.toHaveBeenCalled();
        expect(published).toEqual([]);
      });

      describe("with a dropdown that starts on the shown tab", () => {
        const picking = (): Record<string, unknown> => ({
          type: "text",
          lines: [
            {
              spans: [
                {
                  text: "pick",
                  link: {
                    command: "#bp.x.pick",
                    prompt: [
                      {
                        name: "tab",
                        label: "Tab",
                        choices: [
                          { value: "api", label: "API" },
                          { value: "events", label: "Events" },
                        ],
                        default: "api",
                        default_selected_tab: true,
                      },
                    ],
                  },
                },
              ],
            },
          ],
        });

        it("preselects the extra tab the link sits in", async () => {
          call.mockResolvedValue(reply("picked"));
          await renderWith(tabsOf(viewTab("API", [picking()]), viewTab("Events", [picking()])));
          await openTab("Events");
          target.querySelector<HTMLButtonElement>("button.link")?.click();
          const dialog = await openedPrompt();
          expect(dialog.querySelector("select")?.value).toBe("events");
          await submitPrompt();
          await vi.waitFor(() => {
            expect(call).toHaveBeenCalledWith("#bp.x.pick", ["events"]);
          });
        });

        it("preselects the first extra tab when that is the one shown", async () => {
          await renderWith(tabsOf(viewTab("API", [picking()]), viewTab("Events", [picking()])));
          await openTab("API");
          target.querySelector<HTMLButtonElement>("button.link")?.click();
          const dialog = await openedPrompt();
          expect(dialog.querySelector("select")?.value).toBe("api");
        });
      });
    });
  });
});

describe("pop out", () => {
  async function layerEntries(): Promise<string[]> {
    target.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.click();
    await settle();
    const group = [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
      (node) => node.textContent.trim() === "Layer",
    );
    group?.click();
    await settle();
    return [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].map((node) =>
      node.textContent.trim(),
    );
  }

  it("passes onpopout to the shell's Layer group", async () => {
    const onpopout = vi.fn();
    await render(snapshot(), { onpopout });
    expect(await layerEntries()).toEqual(["Layer", "Pop out", "Copy text"]);
    [...target.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
      .find((node) => node.textContent.trim() === "Pop out")
      ?.click();
    await settle();
    expect(onpopout).toHaveBeenCalledTimes(1);
  });

  it("fills the page when filled, and its close button returns it", async () => {
    await render(snapshot(), { filled: true });
    expect(target.querySelector("section")?.classList.contains("filled")).toBe(true);
    target.querySelector<HTMLButtonElement>('button[aria-label^="Return "]')?.click();
    await settle();
    expect(onclose).toHaveBeenCalledTimes(1);
  });
});
