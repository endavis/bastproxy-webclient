// Provider display hints: how the owner of a topic's data suggests showing it. Core passes them
// in hello.topic_hints without reading them; the client keeps what is well formed and ignores
// the rest, so a bad hint never costs the connection.

export interface FieldHint {
  name: string;
  label: string;
}

export interface ProviderHints {
  title?: string;
  fields?: FieldHint[];
  countdown?: string[];
  open_on_change?: boolean;
  /** Open once, on the first non-empty data, while the window has no stored state. Core refuses it together with open_on_change true; the client keeps both and open_on_change wins. */
  open_on_first_view?: boolean;
  empty?: string;
}

/** The keys of providerHints; schema.test.ts fails when they drift from the schema. */
export const HINT_KEYS = [
  "title",
  "fields",
  "countdown",
  "open_on_change",
  "open_on_first_view",
  "empty",
] as const;

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function parseFields(value: unknown): FieldHint[] | null {
  if (!Array.isArray(value)) return null;
  const fields: FieldHint[] = [];
  for (const item of value) {
    if (!isRecord(item) || !isNonEmptyString(item["name"]) || typeof item["label"] !== "string") {
      return null;
    }
    fields.push({ name: item["name"], label: item["label"] });
  }
  return fields;
}

function parseCountdown(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every(isNonEmptyString)) return null;
  return [...(value as string[])];
}

function parseHints(value: unknown): ProviderHints | null {
  if (!isRecord(value)) return null;
  const hints: ProviderHints = {};
  if (isNonEmptyString(value["title"])) hints.title = value["title"];
  const fields = parseFields(value["fields"]);
  if (fields !== null) hints.fields = fields;
  const countdown = parseCountdown(value["countdown"]);
  if (countdown !== null) hints.countdown = countdown;
  if (typeof value["open_on_change"] === "boolean") hints.open_on_change = value["open_on_change"];
  if (typeof value["open_on_first_view"] === "boolean") {
    hints.open_on_first_view = value["open_on_first_view"];
  }
  if (isNonEmptyString(value["empty"])) hints.empty = value["empty"];
  return Object.keys(hints).length > 0 ? hints : null;
}

/** The well-formed hints of a hello's topic_hints, by topic; anything else is left out. */
export function parseTopicHints(value: unknown): Record<string, ProviderHints> {
  const result: Record<string, ProviderHints> = {};
  if (!isRecord(value)) return result;
  for (const [topic, raw] of Object.entries(value)) {
    const hints = parseHints(raw);
    if (hints !== null) result[topic] = hints;
  }
  return result;
}
