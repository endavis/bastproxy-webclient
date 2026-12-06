import { RequestError, type Connection } from "../protocol/connection";
import { isEmptyAppearance, parseAppearance, type Appearance } from "../windows/appearance";
import { parseWindowRecord, type WindowRecord } from "../windows/storage";

/** The version of the layout payload this client writes and reads. */
const LAYOUT_VERSION = 1;

/** The windows of a layout, by topic. */
export type LayoutWindows = Record<string, WindowRecord>;

/** One entry of the proxy's layout list. */
interface LayoutSummary {
  name: string;
  /** When the layout was saved, in seconds since the epoch. */
  updated: number;
  default: boolean;
}

export interface LayoutList {
  layouts: LayoutSummary[];
  default: string | null;
}

/**
 * What this session may do with layouts: unknown until the probe answers, unavailable when the
 * proxy has no layouts plugin (or did not answer), view-only to load only, full to change too.
 */
export type LayoutAccess = "unknown" | "unavailable" | "view-only" | "full";

/** The part of a connection the layout requests use. */
export type Requester = Pick<Connection, "request">;

const PREFIX = "web.layouts.";

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The payload the proxy stores for the windows. */
export function encodeLayout(windows: LayoutWindows, appearance: Appearance = {}): Json {
  return {
    version: LAYOUT_VERSION,
    windows,
    ...(isEmptyAppearance(appearance) ? {} : { appearance }),
  };
}

/**
 * The windows of a stored payload, or null when it is not a payload of this version. A window
 * record that cannot be used is left out; the rest still load.
 */
export function decodeLayout(value: unknown): LayoutWindows | null {
  if (!isRecord(value) || value["version"] !== LAYOUT_VERSION) return null;
  const stored = value["windows"];
  if (!isRecord(stored)) return null;
  const windows: LayoutWindows = {};
  for (const [topic, raw] of Object.entries(stored)) {
    const record = parseWindowRecord(raw);
    if (record !== null) windows[topic] = record;
  }
  return windows;
}

function badAnswer(name: string): RequestError {
  return new RequestError("bad_response", `The proxy's answer to ${name} was not understood.`);
}

function parseSummary(value: unknown): LayoutSummary | null {
  if (!isRecord(value)) return null;
  const { name, updated } = value;
  if (typeof name !== "string" || typeof updated !== "number") return null;
  return { name, updated, default: value["default"] === true };
}

/** The saved layouts, with the default's name. */
export async function listLayouts(connection: Requester): Promise<LayoutList> {
  const data = await connection.request(`${PREFIX}list`);
  if (!isRecord(data) || !Array.isArray(data["layouts"])) throw badAnswer(`${PREFIX}list`);
  const layouts = data["layouts"].flatMap((entry: unknown) => parseSummary(entry) ?? []);
  const name = data["default"];
  return { layouts, default: typeof name === "string" ? name : null };
}

/** A loaded layout; windows is null when the proxy has none to give (no default is set). */
export interface LoadedLayout {
  name: string | null;
  windows: LayoutWindows | null;
  /** The global defaults the layout carries; absent when it has none or has no windows. */
  appearance?: Appearance;
}

/** Load a layout by name, or the default one when no name is given. */
export async function loadLayout(connection: Requester, name?: string): Promise<LoadedLayout> {
  const data = await connection.request(`${PREFIX}load`, name === undefined ? undefined : { name });
  if (!isRecord(data)) throw badAnswer(`${PREFIX}load`);
  const loaded = data["name"];
  const raw = data["layout"];
  const windows = raw === null || raw === undefined ? null : decodeLayout(raw);
  const appearance = windows !== null && isRecord(raw) ? parseAppearance(raw["appearance"]) : {};
  return {
    name: typeof loaded === "string" ? loaded : null,
    windows,
    ...(isEmptyAppearance(appearance) ? {} : { appearance }),
  };
}

/** Save the windows under a name, replacing a layout of that name. */
export async function saveLayout(
  connection: Requester,
  name: string,
  windows: LayoutWindows,
  appearance?: Appearance,
): Promise<void> {
  await connection.request(`${PREFIX}save`, { name, layout: encodeLayout(windows, appearance) });
}

export async function renameLayout(
  connection: Requester,
  name: string,
  newName: string,
): Promise<void> {
  await connection.request(`${PREFIX}rename`, { name, new_name: newName });
}

export async function deleteLayout(connection: Requester, name: string): Promise<void> {
  await connection.request(`${PREFIX}delete`, { name });
}

/** Make a layout the default, or clear the default with null. */
export async function setDefaultLayout(connection: Requester, name: string | null): Promise<void> {
  await connection.request(`${PREFIX}default`, { name });
}

/** The request codes that say the plugin is missing or that nothing answered. */
const NO_ANSWER: ReadonlySet<string> = new Set(["unknown_request", "timeout", "disconnected"]);

/**
 * Find out whether the proxy has the layouts plugin, and what this session may do with it. Sends
 * a list, which reads only: unknown_request means there is no plugin, any other answer means
 * there is one. A timeout or a closed connection is no answer, so "unavailable". Whether the
 * session may change layouts is the hello's view_only flag, passed in.
 */
export async function probeLayoutAccess(
  connection: Requester,
  viewOnly: boolean,
): Promise<LayoutAccess> {
  try {
    await listLayouts(connection);
  } catch (error) {
    if (!(error instanceof RequestError) || NO_ANSWER.has(error.code)) return "unavailable";
  }
  return viewOnly ? "view-only" : "full";
}

const ERROR_TEXT: Readonly<Record<string, string>> = {
  layout_too_large: "The layout is too large for the proxy to store.",
  not_json: "The layout could not be stored as JSON.",
  bad_layout: "The proxy did not accept the layout.",
  bad_name: "A layout name is 1 to 64 characters, with no space at either end.",
  bad_request: "The proxy did not understand the request.",
  unknown_layout: "There is no layout with that name.",
  name_taken: "A layout with that name already exists.",
  too_many_layouts: "The proxy holds 50 layouts. Delete one first.",
  save_failed: "The proxy could not write the layouts file. Nothing changed.",
  view_only: "This session is view only and cannot change layouts.",
  unknown_request: "The proxy has no layouts plugin loaded.",
  timeout: "The proxy did not answer in time.",
  disconnected: "The connection to the proxy is not open.",
  error: "The proxy failed to handle the request.",
  bad_response: "The proxy's answer was not understood.",
};

/** What to tell the user about a failed layout request. */
export function layoutErrorText(error: unknown): string {
  if (error instanceof RequestError) {
    return ERROR_TEXT[error.code] ?? `The proxy refused the request (${error.code}).`;
  }
  return "The layout request failed.";
}
