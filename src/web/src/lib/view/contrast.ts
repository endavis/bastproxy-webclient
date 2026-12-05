import { xtermColour } from "../terminal/palette";

/** The least WCAG contrast ratio normal text needs (level AA). */
const MIN_CONTRAST = 4.5;

function channel(value: number): number {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

/** The WCAG relative luminance of a `#rrggbb` colour, 0 (black) to 1 (white). */
export function luminance(colour: string): number {
  const red = parseInt(colour.slice(1, 3), 16);
  const green = parseInt(colour.slice(3, 5), 16);
  const blue = parseInt(colour.slice(5, 7), 16);
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

/** The WCAG contrast ratio of two `#rrggbb` colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Black or white, whichever has the higher contrast against `fill`. */
export function pickText(fill: string): "#000000" | "#ffffff" {
  return contrastRatio("#000000", fill) >= contrastRatio("#ffffff", fill) ? "#000000" : "#ffffff";
}

/** The chip colours of a badge span: `null` when it has neither colour (plain text). */
export interface Chip {
  background: string;
  color: string;
}

/**
 * The chip a badge span draws: the fill is `bg` when set, else `fg`. The text is `fg` only when
 * both are set and `fg` has at least 4.5:1 against `bg`; otherwise black or white by contrast.
 */
export function badgeChip(fg: number | null, bg: number | null): Chip | null {
  if (fg === null && bg === null) return null;
  const fill = xtermColour((bg ?? fg) as number);
  if (fg !== null && bg !== null) {
    const own = xtermColour(fg);
    if (contrastRatio(own, fill) >= MIN_CONTRAST) return { background: fill, color: own };
  }
  return { background: fill, color: pickText(fill) };
}
