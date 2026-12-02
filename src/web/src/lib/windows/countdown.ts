/** Whole seconds left until an end time in epoch seconds; never below zero. */
export function remainingSeconds(endEpochS: number, nowMs: number): number {
  return Math.max(0, Math.ceil(endEpochS - nowMs / 1000));
}

/** The countdown formats; schema.test.ts checks them against the view schema. */
export const COUNTDOWN_FORMATS = ["auto", "mm:ss", "h:mm:ss"] as const;

export type CountdownFormat = (typeof COUNTDOWN_FORMATS)[number];

/**
 * Seconds as text. `auto` is m:ss under an hour and h:mm:ss from an hour; `mm:ss` is the total
 * minutes (at least two digits) and seconds; `h:mm:ss` always shows hours.
 */
export function formatRemaining(seconds: number, format: CountdownFormat = "auto"): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  if (format === "mm:ss") return `${String(Math.floor(total / 60)).padStart(2, "0")}:${s}`;
  if (format === "h:mm:ss" || h > 0) return `${h}:${String(m).padStart(2, "0")}:${s}`;
  return `${m}:${s}`;
}
