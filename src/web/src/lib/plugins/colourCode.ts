import { xtermColour } from "../terminal/palette";

const LETTERS = "krgybmcw";

/**
 * The `#rrggbb` of a bastproxy colour code: `@` and a letter (`k r g y b m c w`, lower case for
 * colours 0 to 7, upper case for 8 to 15), or `@x` / `@z` and 1 to 3 digits for the xterm
 * palette. Null when the text is not one code.
 */
export function codeColour(code: string): string | null {
  const letter = /^@([krgybmcwKRGYBMCW])$/.exec(code.trim());
  if (letter?.[1] !== undefined) {
    const index = LETTERS.indexOf(letter[1].toLowerCase());
    return xtermColour(letter[1] === letter[1].toLowerCase() ? index : index + 8);
  }
  const number = /^@[xz](\d{1,3})$/.exec(code.trim());
  if (number?.[1] !== undefined) {
    const index = Number(number[1]);
    return index <= 255 ? xtermColour(index) : null;
  }
  return null;
}

function rgb(colour: string): [number, number, number] {
  return [
    parseInt(colour.slice(1, 3), 16),
    parseInt(colour.slice(3, 5), 16),
    parseInt(colour.slice(5, 7), 16),
  ];
}

/** The colour code of the palette entry nearest to a `#rrggbb`; a letter code for 0 to 15. */
export function nearestCode(colour: string): string {
  const [red, green, blue] = rgb(colour);
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < 256; index += 1) {
    const [r, g, b] = rgb(xtermColour(index));
    const distance = (r - red) ** 2 + (g - green) ** 2 + (b - blue) ** 2;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  if (best < 8) return `@${LETTERS.charAt(best)}`;
  if (best < 16) return `@${LETTERS.charAt(best - 8).toUpperCase()}`;
  return `@x${String(best)}`;
}
