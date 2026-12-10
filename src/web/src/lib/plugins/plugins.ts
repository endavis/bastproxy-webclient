import { RequestError, type Connection } from "../protocol/connection";
import { parseView, type ViewTab } from "../view/model";

/** The data topic that carries the loaded plugins and their visible setting values. */
export const PLUGINS_TOPIC = "web.plugins.state";

const PREFIX = "web.plugins.";

/** The part of a connection the plugin requests use. */
export type Requester = Pick<Connection, "request">;

/** One loaded plugin, as the proxy lists it. */
export interface PluginSummary {
  id: string;
  name: string;
  shortName: string;
  package: string;
  version: string;
  purpose: string;
  canReload: boolean;
  canUnload: boolean;
}

/** The topic's snapshot: the loaded plugins and the values of their visible, non-secret settings. */
export interface PluginState {
  plugins: PluginSummary[];
  settings: Record<string, Record<string, unknown>>;
}

/** One setting of a plugin. A secret one has no value and no default. */
export interface PluginSetting {
  name: string;
  type: string;
  value: unknown;
  default: unknown;
  help: string;
  readonly: boolean;
  secret: boolean;
}

/** One argument of a command, as argparse describes it. */
export interface PluginArgument {
  name: string;
  help: string;
  required: boolean;
  /** The option strings such as `-n` and `--name`; empty for a positional argument. */
  flags: string[];
  default: unknown;
  /** argparse's nargs: a count, `?`, `*` or `+`; null when it takes one value. */
  nargs: string | number | null;
  /** The values it accepts, as text; null when it takes any. */
  choices: string[] | null;
}

export interface PluginCommand {
  name: string;
  /** The full command to type. */
  command: string;
  group: string;
  shortHelp: string;
  description: string;
  arguments: PluginArgument[];
}

/** The tabs the window draws itself, in order; an extra tab with one of these ids or labels is skipped. */
export const BUILT_IN_TABS: readonly string[] = ["Settings", "Commands", "Help"];

export interface PluginDetail {
  plugin: string;
  help: string;
  settings: PluginSetting[];
  commands: PluginCommand[];
  /**
   * The extra view tabs core adds after the built-in ones: null when the proxy sent no `tabs`
   * field (an older proxy), an empty list when it sent one that holds nothing usable.
   */
  tabs: ViewTab[] | null;
}

/** The packages of the listed plugins, each with its plugins; both sorted by name. */
export interface PackageGroup {
  package: string;
  plugins: PluginSummary[];
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/** A plugin's version: core sends a number, a string is taken as is, anything else is empty. */
function versionText(value: unknown): string {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function parseSummary(value: unknown): PluginSummary | null {
  if (!isRecord(value) || typeof value["id"] !== "string") return null;
  const id = value["id"];
  return {
    id,
    name: text(value["name"], id),
    shortName: text(value["short_name"], id),
    package: text(value["package"]),
    version: versionText(value["version"]),
    purpose: text(value["purpose"]),
    canReload: value["can_reload"] === true,
    canUnload: value["can_unload"] === true,
  };
}

/** The snapshot of the plugins topic, or null when the data is not one. */
export function parsePluginState(data: unknown): PluginState | null {
  if (!isRecord(data) || !Array.isArray(data["plugins"])) return null;
  const plugins = data["plugins"].flatMap((entry: unknown) => parseSummary(entry) ?? []);
  const settings: Record<string, Record<string, unknown>> = {};
  const raw = data["settings"];
  if (isRecord(raw)) {
    for (const [plugin, values] of Object.entries(raw)) {
      if (isRecord(values)) settings[plugin] = values;
    }
  }
  return { plugins, settings };
}

/** The listed plugin with this id, if it is loaded. */
export function getPlugin(state: PluginState | null, id: string): PluginSummary | undefined {
  return state?.plugins.find((plugin) => plugin.id === id);
}

export function groupByPackage(plugins: readonly PluginSummary[]): PackageGroup[] {
  const groups = new Map<string, PluginSummary[]>();
  for (const plugin of plugins) {
    const list = groups.get(plugin.package) ?? [];
    list.push(plugin);
    groups.set(plugin.package, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, list]) => ({
      package: name,
      plugins: [...list].sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

function parseSetting(value: unknown): PluginSetting | null {
  if (!isRecord(value) || typeof value["name"] !== "string") return null;
  return {
    name: value["name"],
    type: text(value["type"]),
    value: value["value"],
    default: value["default"],
    help: text(value["help"]),
    readonly: value["readonly"] === true,
    secret: value["secret"] === true,
  };
}

function parseChoices(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const choices = value.flatMap((choice: unknown) =>
    typeof choice === "string" || typeof choice === "number" || typeof choice === "boolean"
      ? [String(choice)]
      : [],
  );
  return choices.length === 0 ? null : choices;
}

function parseArgument(value: unknown): PluginArgument | null {
  if (!isRecord(value) || typeof value["name"] !== "string") return null;
  const nargs = value["nargs"];
  const flags = value["flags"];
  return {
    name: value["name"],
    help: text(value["help"]),
    required: value["required"] !== false,
    flags: Array.isArray(flags)
      ? flags.filter((flag: unknown): flag is string => typeof flag === "string")
      : [],
    default: value["default"] ?? null,
    nargs: typeof nargs === "string" || typeof nargs === "number" ? nargs : null,
    choices: parseChoices(value["choices"]),
  };
}

/**
 * Whether an argument is the `-h` / `--help` switch. Core sends it in a command's arguments by
 * mistake (endavis/bastproxy#1018, not fixed yet): it would show as a form field that prints help
 * instead of running the command. `parseCommand` drops it, the one place that does; this can go
 * once #1018 lands.
 */
export function isHelpArgument(argument: PluginArgument): boolean {
  return argument.flags.some((flag) => flag === "-h" || flag === "--help");
}

function parseCommand(value: unknown): PluginCommand | null {
  if (!isRecord(value) || typeof value["command"] !== "string") return null;
  const args = Array.isArray(value["arguments"]) ? value["arguments"] : [];
  return {
    name: text(value["name"], value["command"]),
    command: value["command"],
    group: text(value["group"]),
    shortHelp: text(value["short_help"]),
    description: text(value["description"]),
    arguments: args
      .flatMap((entry: unknown) => parseArgument(entry) ?? [])
      .filter((argument) => !isHelpArgument(argument)),
  };
}

function badAnswer(name: string): RequestError {
  return new RequestError("bad_response", `The proxy's answer to ${name} was not understood.`);
}

/**
 * The extra tabs of a `web.plugins.get` answer. A missing field is null; a field that is not a
 * view `tabs` node gives an empty list, and a tab whose id or label is a built-in one, or whose id is an earlier
 * extra one is skipped. Each case that drops something warns.
 */
function parseExtraTabs(raw: unknown): ViewTab[] | null {
  if (raw === undefined) return null;
  const node = parseView({ type: "view", v: 1, body: [raw] })?.body[0];
  if (node?.type !== "tabs") {
    console.warn("plugins: ignored a tabs field that is not a tabs node");
    return [];
  }
  const seen = new Set<string>(BUILT_IN_TABS);
  const kept: ViewTab[] = [];
  for (const tab of node.tabs) {
    if (seen.has(tab.id) || BUILT_IN_TABS.includes(tab.label)) {
      console.warn(`plugins: skipped the tab ${tab.id}, its id or label is already in use`);
      continue;
    }
    seen.add(tab.id);
    kept.push(tab);
  }
  return kept;
}

/** Fetch one plugin's help, settings, commands and extra tabs. */
export async function fetchPlugin(connection: Requester, plugin: string): Promise<PluginDetail> {
  const data = await connection.request(`${PREFIX}get`, { plugin });
  if (!isRecord(data) || !Array.isArray(data["settings"]) || !Array.isArray(data["commands"])) {
    throw badAnswer(`${PREFIX}get`);
  }
  return {
    plugin: text(data["plugin"], plugin),
    help: text(data["help"]),
    settings: data["settings"].flatMap((entry: unknown) => parseSetting(entry) ?? []),
    commands: data["commands"].flatMap((entry: unknown) => parseCommand(entry) ?? []),
    tabs: parseExtraTabs(data["tabs"]),
  };
}

/** What a successful change answers: the setting's new value and the proxy's message. */
export interface SettingChange {
  value: unknown;
  message: string;
}

async function change(connection: Requester, data: Json): Promise<SettingChange> {
  const answer = await connection.request(`${PREFIX}set`, data);
  if (!isRecord(answer)) throw badAnswer(`${PREFIX}set`);
  return { value: answer["value"], message: text(answer["message"]) };
}

/** Set a setting to a value. The proxy checks it as the `set` command does. */
export function setSetting(
  connection: Requester,
  plugin: string,
  setting: string,
  value: string,
): Promise<SettingChange> {
  return change(connection, { plugin, setting, value });
}

/** Put a setting back to its default. */
export function restoreDefault(
  connection: Requester,
  plugin: string,
  setting: string,
): Promise<SettingChange> {
  return change(connection, { plugin, setting, default: true });
}

/** A value as the text a field shows: a string as is, a list or object as JSON. */
export function settingText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/** Whether a setting's value differs from its default (a secret one never does). */
export function isModified(setting: PluginSetting, value: unknown): boolean {
  return !setting.secret && settingText(value) !== settingText(setting.default);
}

/** Whether every word of the filter is in one of the texts, ignoring case; an empty filter matches. */
export function matchesFilter(filter: string, ...texts: readonly string[]): boolean {
  const words = filter
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== "");
  const haystack = texts.join("\n").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** The commands of one group, in the order the proxy sent them. */
export interface CommandGroup {
  group: string;
  commands: PluginCommand[];
}

/** The commands split by their `group`, the groups in order of first appearance. */
export function groupCommands(commands: readonly PluginCommand[]): CommandGroup[] {
  const groups = new Map<string, PluginCommand[]>();
  for (const command of commands) {
    const list = groups.get(command.group) ?? [];
    list.push(command);
    groups.set(command.group, list);
  }
  return [...groups.entries()].map(([group, list]) => ({ group, commands: list }));
}

/** The command that reloads or unloads a plugin, as typed in the input bar. */
export function pluginCommandLine(action: "reload" | "unload", id: string): string {
  return `#bp.core.pluginm.${action} ${id}`;
}

const ERROR_TEXT: Readonly<Record<string, string>> = {
  bad_request: "The proxy did not understand the request.",
  unknown_plugin: "The plugin is not loaded.",
  view_only: "This session is view only and cannot change settings.",
  unknown_request: "The proxy has no plugin menu support.",
  timeout: "The proxy did not answer in time.",
  disconnected: "The connection to the proxy is not open.",
  error: "The proxy failed to handle the request.",
  bad_response: "The proxy's answer was not understood.",
};

/**
 * What to tell the user about a failed plugin request. A refused value (`invalid`) carries the
 * proxy's own message, which says why; the other codes get a fixed text.
 */
export function pluginErrorText(error: unknown): string {
  if (error instanceof RequestError) {
    if (error.code === "invalid" && error.message !== "") return error.message;
    return ERROR_TEXT[error.code] ?? `The proxy refused the request (${error.code}).`;
  }
  return "The plugin request failed.";
}
