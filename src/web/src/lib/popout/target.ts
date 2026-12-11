/** The one window a popped-out page shows: a topic's data window or a plugin's window. */
export type PopoutTarget = { kind: "topic"; id: string } | { kind: "plugin"; id: string };

const MAX_ID_LENGTH = 256;
const PRINTABLE_ASCII = /^[\x20-\x7e]+$/;

function validId(value: string | null): value is string {
  return value !== null && value.length <= MAX_ID_LENGTH && PRINTABLE_ASCII.test(value);
}

/**
 * The window a page's query string asks for: exactly one of `window` (a topic) or `plugin` (a
 * plugin id), non-empty, at most 256 printable ASCII characters. Null for anything else, which
 * is the main page.
 */
export function parsePopoutTarget(search: string): PopoutTarget | null {
  const params = new URLSearchParams(search);
  const topic = params.get("window");
  const plugin = params.get("plugin");
  if (topic !== null && plugin !== null) return null;
  if (validId(topic)) return { kind: "topic", id: topic };
  if (validId(plugin)) return { kind: "plugin", id: plugin };
  return null;
}

/** The query string (without the `?`) that opens a target. */
export function popoutQuery(target: PopoutTarget): string {
  const name = target.kind === "topic" ? "window" : "plugin";
  return new URLSearchParams({ [name]: target.id }).toString();
}

/** The address of a target's own page: this page's path with the target's query. */
export function popoutUrl(location: Pick<Location, "pathname">, target: PopoutTarget): string {
  return `${location.pathname}?${popoutQuery(target)}`;
}

/** A string that names a target, for sets and maps. */
export function targetKey(target: PopoutTarget): string {
  return `${target.kind}:${target.id}`;
}
