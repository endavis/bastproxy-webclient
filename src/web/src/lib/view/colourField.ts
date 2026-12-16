// The colour codes a colour prompt field takes (core #1102): `@` and one of 16 letters, or `@x`
// and an xterm 256-colour index as three digits. Parsing is strict to what core accepts, so it
// does not reuse the lenient colour-code reader of the plugin output.

import { xtermColour } from "../terminal/palette";
import { isColourCode } from "./model";
import { pickText } from "./contrast";

/** The basic colour letters in xterm palette order: index 0 to 7 normal, 8 to 15 bright. */
export const COLOUR_LETTERS = "krgybmcwDRGYBMCW";

/** The names of the 16 basic colours, in COLOUR_LETTERS order. */
export const COLOUR_NAMES: readonly string[] = [
  "Black",
  "Red",
  "Green",
  "Yellow",
  "Blue",
  "Magenta",
  "Cyan",
  "White",
  "Grey",
  "Bright red",
  "Bright green",
  "Bright yellow",
  "Bright blue",
  "Bright magenta",
  "Bright cyan",
  "Bright white",
];

/** The code of the basic colour at an index from 0 to 15, e.g. 9 is `@R`. */
export function basicCode(index: number): string {
  return `@${COLOUR_LETTERS.charAt(index)}`;
}

/** The grid code of an xterm index from 0 to 255: `@x` and three digits, e.g. `@x016`. */
export function gridCode(index: number): string {
  return `@x${String(index).padStart(3, "0")}`;
}

/** The xterm palette index a colour code names, or null when it is not a code core accepts. */
export function colourIndex(code: string): number | null {
  if (!isColourCode(code)) return null;
  if (code.charAt(1) === "x") return Number(code.slice(2));
  return COLOUR_LETTERS.indexOf(code.charAt(1));
}

/** The name of a colour code: the basic name for a letter, "Colour N" for a grid code; "" if invalid. */
export function colourName(code: string): string {
  const index = colourIndex(code);
  if (index === null) return "";
  if (code.charAt(1) === "x") return `Colour ${String(index)}`;
  return COLOUR_NAMES[index] ?? "";
}

/** The chip colours of a swatch: the code's colour as background, black or white text on it. */
export function swatch(code: string): { background: string; color: string } {
  const index = colourIndex(code) ?? 0;
  const background = xtermColour(index);
  return { background, color: pickText(background) };
}
