const BASE_COLOURS: readonly string[] = [
  "#000000",
  "#cd0000",
  "#00cd00",
  "#cdcd00",
  "#0000ee",
  "#cd00cd",
  "#00cdcd",
  "#e5e5e5",
  "#7f7f7f",
  "#ff0000",
  "#00ff00",
  "#ffff00",
  "#5c5cff",
  "#ff00ff",
  "#00ffff",
  "#ffffff",
];

const CUBE_LEVELS: readonly number[] = [0, 95, 135, 175, 215, 255];

function hex(value: number): string {
  return value.toString(16).padStart(2, "0");
}

/** The xterm 256-colour palette entry for an index from 0 to 255, as `#rrggbb`. */
export function xtermColour(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 255) {
    throw new RangeError(`A colour index is 0 to 255, not ${index}.`);
  }
  const base = BASE_COLOURS[index];
  if (base !== undefined) return base;
  if (index >= 232) {
    const grey = hex(8 + (index - 232) * 10);
    return `#${grey}${grey}${grey}`;
  }
  const cube = index - 16;
  const red = CUBE_LEVELS[Math.floor(cube / 36)] ?? 0;
  const green = CUBE_LEVELS[Math.floor(cube / 6) % 6] ?? 0;
  const blue = CUBE_LEVELS[cube % 6] ?? 0;
  return `#${hex(red)}${hex(green)}${hex(blue)}`;
}

/** The text of `colours.css`: a foreground and a background class per palette entry. */
export function paletteCss(): string {
  const rules: string[] = [];
  for (let index = 0; index < 256; index += 1) {
    rules.push(`.fg-${index} { color: ${xtermColour(index)}; }`);
  }
  for (let index = 0; index < 256; index += 1) {
    rules.push(`.bg-${index} { background-color: ${xtermColour(index)}; }`);
  }
  return `/* Generated from paletteCss() in palette.ts; palette.test.ts fails when they differ. */\n${rules.join("\n")}\n`;
}
