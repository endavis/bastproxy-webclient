// The shared notion of "no data" for a topic value.

/** True for a plain object: not null, not an array. */
export function isRecord(item: unknown): item is Record<string, unknown> {
  return typeof item === "object" && item !== null && !Array.isArray(item);
}

/** True for null, undefined, an empty array and an empty object. */
export function isEmpty(item: unknown): boolean {
  if (item === null || item === undefined) return true;
  if (Array.isArray(item)) return item.length === 0;
  return isRecord(item) && Object.keys(item).length === 0;
}
