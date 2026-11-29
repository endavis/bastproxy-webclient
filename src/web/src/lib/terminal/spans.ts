import type { OutputLine } from "../protocol/types";

type Span = OutputLine["spans"][number];

/** The CSS classes of a span: the palette class of each colour it has, and bold. */
export function spanClass(span: Span): string {
  const classes: string[] = [];
  if (span.fg !== null) classes.push(`fg-${span.fg}`);
  if (span.bg !== null) classes.push(`bg-${span.bg}`);
  if (span.bold) classes.push("bold");
  return classes.join(" ");
}
