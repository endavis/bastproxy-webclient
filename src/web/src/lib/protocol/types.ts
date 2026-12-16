// Types of the proxy's client socket, protocol v1. The vendored socket-v1.schema.json is the
// source of truth; schema.test.ts fails when a constant or a field table here drifts from it.

import { parseWindowAction } from "./windowActions";

export const PROTOCOL_VERSION = 1;

export const SERVER_MESSAGE_TYPES = [
  "hello",
  "topics",
  "output",
  "replay",
  "snapshot",
  "update",
  "result",
  "response",
  "error",
  "pong",
  "window_action",
] as const;
export const CLIENT_MESSAGE_TYPES = [
  "input",
  "cols",
  "subscribe",
  "unsubscribe",
  "call",
  "request",
  "tab_selected",
  "ping",
] as const;
export const ERROR_CODES = [
  "bad_json",
  "bad_message",
  "version",
  "unknown_type",
  "internal",
  "unknown_topic",
  "snapshot_failed",
  "topic_removed",
  "view_only",
  "unknown_request",
  "unknown_tab",
] as const;
export const CALL_REASONS = [
  "unknown_command",
  "bad_arguments",
  "failed",
  "error",
  "timeout",
] as const;
export const CLOSE_CODES = [1001, 1003, 1007, 1008, 1009, 1011, 4001] as const;

type ServerMessageType = (typeof SERVER_MESSAGE_TYPES)[number];
type ClientMessageType = (typeof CLIENT_MESSAGE_TYPES)[number];
export type MessageType = ServerMessageType | ClientMessageType;
export type ErrorCode = (typeof ERROR_CODES)[number];
export type CallReason = (typeof CALL_REASONS)[number];
export type CallId = string | number;

/** A run of text with one style; fg and bg are 256-colour indexes or null. */
interface Span {
  text: string;
  fg: number | null;
  bg: number | null;
  bold: boolean;
}

/** What a click on an output span runs: the command and args of a socket call. */
interface OutputLink {
  command: string;
  args?: string | string[];
  /** The full command line, for a tooltip; absent from an older proxy. */
  hint?: string;
}

/** A span of a proxy output line; it may carry a link. MUD output never does. */
interface OutputSpan extends Span {
  link?: OutputLink;
}

/** The keys of an output span; schema.test.ts checks them against the schema. */
export const OUTPUT_SPAN_KEYS = ["text", "fg", "bg", "bold", "link"] as const;
/** The keys of an output span's link; schema.test.ts checks them against the schema. */
export const LINK_KEYS = ["command", "args", "hint", "prompt"] as const;

/** The reply of a command: one list of spans per output line, and the data it set (else null). */
export interface Reply {
  lines: Span[][];
  data: unknown;
}

/** One line of MUD output. */
export interface OutputLine {
  spans: OutputSpan[];
  prompt: boolean;
  record: string;
}

interface Envelope<T extends MessageType> {
  v: typeof PROTOCOL_VERSION;
  type: T;
}

interface HelloMessage extends Envelope<"hello"> {
  protocol: number;
  proxy: string;
  connection: string;
  topics: string[];
  /** True for a view-only session: it may watch but not send. */
  view_only: boolean;
  topic_hints?: unknown;
  packages?: unknown;
}
/** The proxy's topic list after providers came or went; it replaces the one in hello. */
interface TopicsMessage extends Envelope<"topics"> {
  topics: string[];
  topic_hints?: unknown;
  packages?: unknown;
}
interface OutputMessage extends Envelope<"output">, OutputLine {}
/** The recent output the proxy sends once after hello, oldest first. */
interface ReplayMessage extends Envelope<"replay"> {
  lines: OutputMessage[];
  /** On the first replay of a resumed socket: true for only the missed lines, false for all. */
  resumed?: boolean;
}
interface SnapshotMessage extends Envelope<"snapshot"> {
  topic: string;
  data: unknown;
  unavailable?: string;
}
interface UpdateMessage extends Envelope<"update"> {
  topic: string;
  data: unknown;
  unavailable?: string;
}
interface ResultOkMessage extends Envelope<"result"> {
  id: CallId;
  ok: true;
  reply: Reply;
}
interface ResultFailedMessage extends Envelope<"result"> {
  id: CallId;
  ok: false;
  reply: Reply;
  reason: CallReason;
}
export type ResultMessage = ResultOkMessage | ResultFailedMessage;
interface ResponseOkMessage extends Envelope<"response"> {
  id: CallId;
  name: string;
  ok: true;
  data: unknown;
}
interface ResponseFailedMessage extends Envelope<"response"> {
  id: CallId;
  name: string;
  ok: false;
  /** The handler's own code, or the core codes error and timeout. */
  code: string;
  message: string;
}
/** The answer of a plugin's handler to a request. */
export type ResponseMessage = ResponseOkMessage | ResponseFailedMessage;
export interface ErrorMessage extends Envelope<"error"> {
  code: ErrorCode;
  message: string;
  for?: string;
  topic?: string;
  id?: CallId;
}
/** The answer to a ping, carrying the ping's id. */
interface PongMessage extends Envelope<"pong"> {
  id: CallId;
}
/** A plugin acting on its own window: an event, not state; it has no reply. */
interface WindowActionMessage extends Envelope<"window_action"> {
  topic: string;
  action: string;
  value?: boolean | number | string;
}
export type ServerMessage =
  | HelloMessage
  | TopicsMessage
  | OutputMessage
  | ReplayMessage
  | SnapshotMessage
  | UpdateMessage
  | ResultMessage
  | ResponseMessage
  | ErrorMessage
  | PongMessage
  | WindowActionMessage;

interface InputMessage extends Envelope<"input"> {
  text: string;
}
interface ColsMessage extends Envelope<"cols"> {
  cols: number;
  rows?: number;
}
interface SubscribeMessage extends Envelope<"subscribe"> {
  topic: string;
}
interface UnsubscribeMessage extends Envelope<"unsubscribe"> {
  topic: string;
}
interface CallMessage extends Envelope<"call"> {
  id: CallId;
  command: string;
  args?: string | string[] | null;
}
interface RequestMessage extends Envelope<"request"> {
  id: CallId;
  name: string;
  data?: Record<string, unknown>;
}
interface TabSelectedMessage extends Envelope<"tab_selected"> {
  topic: string;
  tab: string;
}
/** A heartbeat; the proxy answers with a pong carrying the same id. */
interface PingMessage extends Envelope<"ping"> {
  id: CallId;
}
export type ClientMessage =
  | InputMessage
  | ColsMessage
  | SubscribeMessage
  | UnsubscribeMessage
  | CallMessage
  | RequestMessage
  | TabSelectedMessage
  | PingMessage;

interface FieldSpec {
  readonly required: readonly string[];
  readonly optional: readonly string[];
}

const BASE = ["v", "type"] as const;

/** The fields of each message: what the schema requires and what it allows besides. */
export const MESSAGE_FIELDS = {
  hello: {
    required: [...BASE, "protocol", "proxy", "connection", "topics", "view_only"],
    optional: ["topic_hints", "packages"],
  },
  topics: { required: [...BASE, "topics"], optional: ["topic_hints", "packages"] },
  output: { required: [...BASE, "spans", "prompt", "record"], optional: [] },
  replay: { required: [...BASE, "lines"], optional: ["resumed"] },
  snapshot: { required: [...BASE, "topic", "data"], optional: ["unavailable"] },
  update: { required: [...BASE, "topic", "data"], optional: ["unavailable"] },
  result: { required: [...BASE, "id", "ok", "reply"], optional: ["reason"] },
  response: { required: [...BASE, "id", "name", "ok", "data"], optional: ["code", "message"] },
  error: { required: [...BASE, "code", "message"], optional: ["for", "topic", "id"] },
  window_action: { required: [...BASE, "topic", "action"], optional: ["value"] },
  input: { required: [...BASE, "text"], optional: [] },
  cols: { required: [...BASE, "cols"], optional: ["rows"] },
  subscribe: { required: [...BASE, "topic"], optional: [] },
  unsubscribe: { required: [...BASE, "topic"], optional: [] },
  call: { required: [...BASE, "id", "command"], optional: ["args"] },
  request: { required: [...BASE, "id", "name"], optional: ["data"] },
  tab_selected: { required: [...BASE, "topic", "tab"], optional: [] },
  pong: { required: [...BASE, "id"], optional: [] },
  ping: { required: [...BASE, "id"], optional: [] },
} as const satisfies Record<MessageType, FieldSpec>;

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A plugin package the proxy has loaded, as About lists it. */
export interface PackageInfo {
  name: string;
  version: string;
  /** An https link to the package's home page. */
  url?: string;
}

/** The keys of a package; schema.test.ts fails when they drift from the schema. */
export const PACKAGE_KEYS = ["name", "version", "url"] as const;
/** The longest name, version and url the schema allows. */
export const MAX_PACKAGE_NAME = 100;
export const MAX_PACKAGE_VERSION = 100;
export const MAX_PACKAGE_URL = 300;

function boundedString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length >= 1 && value.length <= max;
}

/** The url when it is an https link with a host: the schema does not enforce https. */
function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > MAX_PACKAGE_URL) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname !== "" ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The packages of a hello, in the order received. Anything that is not an array gives none; an
 * entry without a usable name and version is dropped and a bad url is dropped from its entry,
 * so a bad value never costs the connection.
 */
export function parsePackages(value: unknown): PackageInfo[] {
  if (!Array.isArray(value)) return [];
  const packages: PackageInfo[] = [];
  for (const item of value as unknown[]) {
    if (!isRecord(item)) continue;
    const { name, version } = item;
    if (!boundedString(name, MAX_PACKAGE_NAME) || !boundedString(version, MAX_PACKAGE_VERSION)) {
      continue;
    }
    const url = httpsUrl(item["url"]);
    packages.push(url === undefined ? { name, version } : { name, version, url });
  }
  return packages;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isColour(value: unknown): boolean {
  return value === null || (typeof value === "number" && Number.isInteger(value));
}

function isSpan(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value["text"] === "string" &&
    isColour(value["fg"]) &&
    isColour(value["bg"]) &&
    typeof value["bold"] === "boolean"
  );
}

function isSpans(value: unknown): boolean {
  return Array.isArray(value) && value.every(isSpan);
}

/** Whether `value` is the lines of a reply: a list of span lists. */
export function isReplyLines(value: unknown): boolean {
  return Array.isArray(value) && value.every(isSpans);
}

function isReply(value: unknown): boolean {
  return (
    isRecord(value) &&
    "data" in value &&
    Array.isArray(value["lines"]) &&
    value["lines"].every(isSpans)
  );
}

function isCallId(value: unknown): boolean {
  return typeof value === "string" || (typeof value === "number" && Number.isInteger(value));
}

function isOneOf(list: readonly unknown[], value: unknown): boolean {
  return list.includes(value);
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isOutput(m: Fields): boolean {
  return isSpans(m["spans"]) && typeof m["prompt"] === "boolean" && typeof m["record"] === "string";
}

function isOutputMessage(value: unknown): boolean {
  return (
    isRecord(value) &&
    MESSAGE_FIELDS.output.required.every((field) => field in value) &&
    value["v"] === PROTOCOL_VERSION &&
    value["type"] === "output" &&
    isOutput(value)
  );
}

const CHECKS: Record<ServerMessageType, (m: Fields) => boolean> = {
  hello: (m) =>
    typeof m["protocol"] === "number" &&
    typeof m["proxy"] === "string" &&
    typeof m["connection"] === "string" &&
    isStringArray(m["topics"]) &&
    typeof m["view_only"] === "boolean",
  topics: (m) => isStringArray(m["topics"]),
  output: isOutput,
  replay: (m) =>
    Array.isArray(m["lines"]) &&
    m["lines"].every(isOutputMessage) &&
    (m["resumed"] === undefined || typeof m["resumed"] === "boolean"),
  snapshot: (m) => typeof m["topic"] === "string" && isOptionalString(m["unavailable"]),
  update: (m) => typeof m["topic"] === "string" && isOptionalString(m["unavailable"]),
  result: (m) =>
    isCallId(m["id"]) &&
    isReply(m["reply"]) &&
    (m["ok"] === true || (m["ok"] === false && isOneOf(CALL_REASONS, m["reason"]))),
  response: (m) =>
    isCallId(m["id"]) &&
    typeof m["name"] === "string" &&
    (m["ok"] === true ||
      (m["ok"] === false &&
        typeof m["code"] === "string" &&
        m["code"] !== "" &&
        typeof m["message"] === "string")),
  error: (m) =>
    isOneOf(ERROR_CODES, m["code"]) &&
    typeof m["message"] === "string" &&
    isOptionalString(m["for"]) &&
    isOptionalString(m["topic"]) &&
    (m["id"] === undefined || isCallId(m["id"])),
  pong: (m) => isCallId(m["id"]),
  window_action: (m) =>
    typeof m["topic"] === "string" &&
    m["topic"] !== "" &&
    parseWindowAction(m["action"], m["value"]) !== null,
};

/**
 * The fields a message always carries when MESSAGE_FIELDS lists more: a failed response has no
 * data, so its required list (the schema's first variant) is too long for it.
 */
const ALWAYS_PRESENT: Partial<Record<ServerMessageType, readonly string[]>> = {
  response: [...BASE, "id", "name", "ok"],
};

function isServerType(value: unknown): value is ServerMessageType {
  return isOneOf(SERVER_MESSAGE_TYPES, value);
}

/**
 * Parse one text frame of the proxy. Returns null for anything that is not a well-formed
 * protocol v1 server message. Fields the schema does not list are tolerated, so a proxy that
 * adds one does not break this client.
 */
export function parseServerMessage(raw: string): ServerMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || value["v"] !== PROTOCOL_VERSION) return null;
  const type = value["type"];
  if (!isServerType(type)) return null;
  const required = ALWAYS_PRESENT[type] ?? MESSAGE_FIELDS[type].required;
  if (!required.every((field) => field in value)) return null;
  if (type === "response" && value["ok"] === true && !("data" in value)) return null;
  return CHECKS[type](value) ? (value as unknown as ServerMessage) : null;
}
