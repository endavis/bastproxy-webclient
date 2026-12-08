import { describe, expect, it, vi } from "vitest";

import { RequestError } from "../protocol/connection";
import {
  fetchPlugin,
  getPlugin,
  groupByPackage,
  groupCommands,
  isHelpArgument,
  isModified,
  matchesFilter,
  pluginCommandLine,
  parsePluginState,
  pluginErrorText,
  restoreDefault,
  setSetting,
  settingText,
  type PluginCommand,
  type PluginSetting,
  type Requester,
} from "./plugins";

const summary = (id: string, pkg: string, name = id): Record<string, unknown> => ({
  id,
  name,
  short_name: name,
  package: pkg,
  version: "1.0",
  purpose: `${name} purpose`,
  can_reload: true,
  can_unload: false,
});

function answering(data: unknown): { connection: Requester; request: ReturnType<typeof vi.fn> } {
  const request = vi.fn().mockResolvedValue(data);
  return { connection: { request } as Requester, request };
}

describe("parsePluginState", () => {
  it("reads the plugins and the values by plugin", () => {
    const state = parsePluginState({
      plugins: [summary("a.b", "core", "B")],
      settings: { "a.b": { port: 80 } },
    });
    expect(state?.plugins).toEqual([
      {
        id: "a.b",
        name: "B",
        shortName: "B",
        package: "core",
        version: "1.0",
        purpose: "B purpose",
        canReload: true,
        canUnload: false,
      },
    ]);
    expect(state?.settings).toEqual({ "a.b": { port: 80 } });
  });

  it("reads a numeric version as text and a missing or odd one as empty", () => {
    const state = parsePluginState({
      plugins: [
        { ...summary("a.one", "core"), version: 1 },
        { ...summary("a.two", "core"), version: null },
        { ...summary("a.three", "core"), version: Number.NaN },
      ],
      settings: {},
    });
    expect(state?.plugins.map((plugin) => plugin.version)).toEqual(["1", "", ""]);
  });

  it("leaves out an entry that is not a plugin and a settings entry that is not a table", () => {
    const state = parsePluginState({
      plugins: [summary("a.b", "core"), { name: "no id" }, 3],
      settings: { "a.b": { x: 1 }, bad: [1] },
    });
    expect(state?.plugins.map((plugin) => plugin.id)).toEqual(["a.b"]);
    expect(Object.keys(state?.settings ?? {})).toEqual(["a.b"]);
  });

  it("tolerates a missing settings table", () => {
    expect(parsePluginState({ plugins: [] })).toEqual({ plugins: [], settings: {} });
  });

  it.each([null, "x", [], { plugins: "no" }])("rejects %j", (data) => {
    expect(parsePluginState(data)).toBeNull();
  });
});

describe("getPlugin", () => {
  const state = parsePluginState({ plugins: [summary("a.b", "core")] });

  it("finds a loaded plugin by id", () => {
    expect(getPlugin(state, "a.b")?.id).toBe("a.b");
  });

  it("is undefined for an unloaded plugin and before the first snapshot", () => {
    expect(getPlugin(state, "x.y")).toBeUndefined();
    expect(getPlugin(null, "a.b")).toBeUndefined();
  });
});

describe("groupByPackage", () => {
  it("groups by package, sorting packages and plugins by name", () => {
    const state = parsePluginState({
      plugins: [
        summary("p.z", "plugins.core", "Zed"),
        summary("t.a", "plugins.test", "Alpha"),
        summary("p.a", "plugins.core", "Able"),
      ],
    });
    const groups = groupByPackage(state?.plugins ?? []);
    expect(groups.map((group) => group.package)).toEqual(["plugins.core", "plugins.test"]);
    expect(groups[0]?.plugins.map((plugin) => plugin.name)).toEqual(["Able", "Zed"]);
  });

  it("has no groups for no plugins", () => {
    expect(groupByPackage([])).toEqual([]);
  });
});

describe("fetchPlugin", () => {
  const detail = {
    plugin: "a.b",
    help: "Help text",
    settings: [
      {
        name: "port",
        type: "int",
        value: 80,
        default: 8080,
        help: "The port",
        readonly: false,
        secret: false,
      },
      { name: "token", type: "str", help: "", readonly: false, secret: true },
      { type: "str" },
    ],
    commands: [
      {
        name: "go",
        command: "#bp.a.b.go",
        group: "g",
        short_help: "Go",
        description: "Go far",
        arguments: [{ name: "where", help: "To", required: true }, "bad"],
      },
      { name: "no command" },
    ],
  };

  it("asks web.plugins.get and reads the answer", async () => {
    const { connection, request } = answering(detail);
    const got = await fetchPlugin(connection, "a.b");
    expect(request).toHaveBeenCalledWith("web.plugins.get", { plugin: "a.b" });
    expect(got.help).toBe("Help text");
    expect(got.settings.map((setting) => setting.name)).toEqual(["port", "token"]);
    expect(got.settings[1]).toMatchObject({ secret: true, value: undefined, default: undefined });
    expect(got.commands).toEqual([
      {
        name: "go",
        command: "#bp.a.b.go",
        group: "g",
        shortHelp: "Go",
        description: "Go far",
        arguments: [
          {
            name: "where",
            help: "To",
            required: true,
            flags: [],
            default: null,
            nargs: null,
            choices: null,
          },
        ],
      },
    ]);
  });

  describe("extra tabs", () => {
    const tab = (label: string): Record<string, unknown> => ({
      type: "tab",
      id: label.toLowerCase(),
      label,
      body: [],
    });

    it("is null without a tabs field", async () => {
      const { connection } = answering(detail);
      expect((await fetchPlugin(connection, "a.b")).tabs).toBeNull();
    });

    it("reads the tabs of a tabs node", async () => {
      const { connection } = answering({
        ...detail,
        tabs: { type: "tabs", tabs: [tab("API"), tab("Events")] },
      });
      const got = await fetchPlugin(connection, "a.b");
      expect(got.tabs?.map((entry) => entry.label)).toEqual(["API", "Events"]);
    });

    it("is empty, with a warning, for a field that is not a tabs node", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { connection } = answering({ ...detail, tabs: { type: "text", lines: [] } });
      expect((await fetchPlugin(connection, "a.b")).tabs).toEqual([]);
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it("skips built-in and repeated labels with a warning each", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const { connection } = answering({
        ...detail,
        tabs: { type: "tabs", tabs: [tab("Settings"), tab("API"), tab("API")] },
      });
      expect((await fetchPlugin(connection, "a.b")).tabs?.map((entry) => entry.label)).toEqual([
        "API",
      ]);
      expect(warn).toHaveBeenCalledTimes(2);
      warn.mockRestore();
    });
  });

  it("rejects an answer that is not a plugin's data", async () => {
    const { connection } = answering({ plugin: "a.b" });
    await expect(fetchPlugin(connection, "a.b")).rejects.toMatchObject({ code: "bad_response" });
  });

  it("passes the proxy's refusal on", async () => {
    const connection = {
      request: vi.fn().mockRejectedValue(new RequestError("unknown_plugin", "m")),
    } as Requester;
    await expect(fetchPlugin(connection, "a.b")).rejects.toMatchObject({ code: "unknown_plugin" });
  });
});

describe("setSetting and restoreDefault", () => {
  it("sends the value as a string and returns the answer", async () => {
    const { connection, request } = answering({ value: 5, message: "port is 5" });
    expect(await setSetting(connection, "a.b", "port", "5")).toEqual({
      value: 5,
      message: "port is 5",
    });
    expect(request).toHaveBeenCalledWith("web.plugins.set", {
      plugin: "a.b",
      setting: "port",
      value: "5",
    });
  });

  it("sends default true to restore the default", async () => {
    const { connection, request } = answering({ value: 80, message: "" });
    await restoreDefault(connection, "a.b", "port");
    expect(request).toHaveBeenCalledWith("web.plugins.set", {
      plugin: "a.b",
      setting: "port",
      default: true,
    });
  });

  it("gives no value for a secret setting's answer", async () => {
    const { connection } = answering({ plugin: "a.b", setting: "token" });
    expect(await setSetting(connection, "a.b", "token", "x")).toEqual({
      value: undefined,
      message: "",
    });
  });

  it("rejects an answer that is not an object", async () => {
    const { connection } = answering("ok");
    await expect(setSetting(connection, "a.b", "port", "5")).rejects.toMatchObject({
      code: "bad_response",
    });
  });
});

describe("argument data", () => {
  it("reads flags, default, nargs and choices as argparse describes them", async () => {
    const { connection } = answering({
      plugin: "a.b",
      help: "",
      settings: [],
      commands: [
        {
          command: "#bp.a.b.go",
          arguments: [
            {
              name: "mode",
              flags: ["-m", "--mode", 3],
              required: false,
              default: "fast",
              nargs: "*",
              choices: ["fast", 2, true, {}],
            },
            { name: "none", flags: "x", nargs: {}, choices: [] },
          ],
        },
      ],
    });
    const got = await fetchPlugin(connection, "a.b");
    expect(got.commands[0]?.arguments).toEqual([
      {
        name: "mode",
        help: "",
        required: false,
        flags: ["-m", "--mode"],
        default: "fast",
        nargs: "*",
        choices: ["fast", "2", "true"],
      },
      {
        name: "none",
        help: "",
        required: true,
        flags: [],
        default: null,
        nargs: null,
        choices: null,
      },
    ]);
  });
});

describe("the help switch core sends by mistake (bastproxy#1018)", () => {
  const argumentOf = (name: string, flags: string[]): Record<string, unknown> => ({
    name,
    flags,
    required: false,
  });

  it("knows -h and --help", () => {
    const base = {
      name: "h",
      help: "",
      required: false,
      default: null,
      nargs: null,
      choices: null,
    };
    expect(isHelpArgument({ ...base, flags: ["-h", "--help"] })).toBe(true);
    expect(isHelpArgument({ ...base, flags: ["--help"] })).toBe(true);
    expect(isHelpArgument({ ...base, flags: ["-h"] })).toBe(true);
    expect(isHelpArgument({ ...base, flags: ["--hello", "-x"] })).toBe(false);
    expect(isHelpArgument({ ...base, flags: [] })).toBe(false);
  });

  it("is dropped from a fetched command's arguments, the others kept in order", async () => {
    const { connection } = answering({
      plugin: "a.b",
      help: "",
      settings: [],
      commands: [
        {
          command: "#bp.a.b.go",
          arguments: [
            argumentOf("who", []),
            argumentOf("help", ["-h", "--help"]),
            argumentOf("loud", ["--loud"]),
          ],
        },
      ],
    });
    const got = await fetchPlugin(connection, "a.b");
    expect(got.commands[0]?.arguments.map((entry) => entry.name)).toEqual(["who", "loud"]);
  });
});

describe("isModified", () => {
  const setting = (value: unknown, def: unknown, secret = false): PluginSetting => ({
    name: "n",
    type: "str",
    value,
    default: def,
    help: "",
    readonly: false,
    secret,
  });

  it("compares the value with the default as text", () => {
    expect(isModified(setting(80, 80), 80)).toBe(false);
    expect(isModified(setting(80, 8080), 80)).toBe(true);
    expect(isModified(setting(["a"], []), ["a"])).toBe(true);
    expect(isModified(setting([], []), [])).toBe(false);
  });

  it("is never true for a secret setting", () => {
    expect(isModified(setting(undefined, undefined, true), "x")).toBe(false);
  });
});

describe("matchesFilter", () => {
  it("matches every word, in any of the texts, ignoring case", () => {
    expect(matchesFilter("", "anything")).toBe(true);
    expect(matchesFilter("  ", "anything")).toBe(true);
    expect(matchesFilter("PORT", "the port", "help")).toBe(true);
    expect(matchesFilter("port help", "the port", "help")).toBe(true);
    expect(matchesFilter("port nope", "the port", "help")).toBe(false);
  });
});

describe("groupCommands", () => {
  const command = (name: string, group: string): PluginCommand => ({
    name,
    command: `#bp.${name}`,
    group,
    shortHelp: "",
    description: "",
    arguments: [],
  });

  it("groups by the group name in order of first appearance", () => {
    const groups = groupCommands([command("a", "x"), command("b", "y"), command("c", "x")]);
    expect(groups.map((entry) => [entry.group, entry.commands.map((c) => c.name)])).toEqual([
      ["x", ["a", "c"]],
      ["y", ["b"]],
    ]);
  });

  it("has no groups for no commands", () => {
    expect(groupCommands([])).toEqual([]);
  });
});

describe("pluginCommandLine", () => {
  it("builds the reload and unload commands of a plugin", () => {
    expect(pluginCommandLine("reload", "plugins.core.web")).toBe(
      "#bp.core.pluginm.reload plugins.core.web",
    );
    expect(pluginCommandLine("unload", "plugins.core.web")).toBe(
      "#bp.core.pluginm.unload plugins.core.web",
    );
  });
});

describe("settingText", () => {
  it.each([
    ["abc", "abc"],
    [5, "5"],
    [false, "false"],
    [undefined, ""],
    [null, ""],
    [[1, "a"], '[1,"a"]'],
    [{ a: 1 }, '{"a":1}'],
  ])("shows %j as %j", (value, shown) => {
    expect(settingText(value)).toBe(shown);
  });
});

describe("pluginErrorText", () => {
  it("shows the proxy's own message for a refused value", () => {
    expect(pluginErrorText(new RequestError("invalid", "port must be 1 to 65535"))).toBe(
      "port must be 1 to 65535",
    );
  });

  it.each([
    ["unknown_plugin", "not loaded"],
    ["view_only", "view only"],
    ["bad_request", "did not understand"],
    ["timeout", "in time"],
  ])("maps %s", (code, part) => {
    expect(pluginErrorText(new RequestError(code, "m"))).toContain(part);
  });

  it("names a code it does not know", () => {
    expect(pluginErrorText(new RequestError("odd", "m"))).toContain("odd");
  });

  it("has a text for an error that is not a request error", () => {
    expect(pluginErrorText(new Error("x"))).toBe("The plugin request failed.");
  });
});
