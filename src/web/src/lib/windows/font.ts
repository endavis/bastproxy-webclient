/** A window's font choice: a family id from a fixed list and a size in percent. */
export interface WindowFont {
  fontFamily?: string;
  fontSize?: number;
}

interface FontFamily {
  id: string;
  label: string;
  css: string;
}

/** The families a window can use. Storage holds the id, never the CSS. */
const FONT_FAMILIES: readonly FontFamily[] = [
  { id: "monospace", label: "Monospace", css: "monospace" },
  { id: "courier", label: "Courier New", css: '"Courier New", Courier, monospace' },
  { id: "consolas", label: "Consolas", css: "Consolas, monospace" },
  { id: "dejavu", label: "DejaVu Sans Mono", css: '"DejaVu Sans Mono", monospace' },
  { id: "sans", label: "Sans-serif", css: "var(--font-interface)" },
];

const MIN_SIZE = 50;
const MAX_SIZE = 200;
const SIZE_STEP = 10;
const DEFAULT_SIZE = 100;

import type { MenuAction, MenuGroup } from "../menu/items";

export function isFontFamily(value: unknown): value is string {
  return typeof value === "string" && FONT_FAMILIES.some((family) => family.id === value);
}

/** An integer percentage from 50 to 200. */
export function isFontSize(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= MIN_SIZE && value <= MAX_SIZE
  );
}

/**
 * The window's Font group, with Type and Size submenus. Entries that do not apply are left out:
 * Larger at the maximum, Smaller at the minimum, Size Default when no size is set. Each Default
 * clears only its own half.
 */
export function fontMenu(font: WindowFont, onfont: (change: WindowFont) => void): MenuGroup {
  const size = font.fontSize ?? DEFAULT_SIZE;
  const types: MenuAction[] = [
    {
      label: "Default",
      checked: font.fontFamily === undefined,
      select: () => {
        onfont({ fontFamily: undefined });
      },
    },
    ...FONT_FAMILIES.map((family) => ({
      label: family.label,
      checked: font.fontFamily === family.id,
      select: () => {
        onfont({ fontFamily: family.id });
      },
    })),
  ];
  const sizes: MenuAction[] = [];
  if (size < MAX_SIZE) {
    sizes.push({
      label: "Larger",
      select: () => {
        onfont({ fontSize: Math.min(MAX_SIZE, size + SIZE_STEP) });
      },
    });
  }
  if (size > MIN_SIZE) {
    sizes.push({
      label: "Smaller",
      select: () => {
        onfont({ fontSize: Math.max(MIN_SIZE, size - SIZE_STEP) });
      },
    });
  }
  if (font.fontSize !== undefined) {
    sizes.push({
      label: "Default",
      select: () => {
        onfont({ fontSize: undefined });
      },
    });
  }
  return {
    label: "Font",
    items: [
      { label: "Type", items: types },
      { label: "Size", items: sizes },
    ],
  };
}

/**
 * Write the font to the element through the CSSOM, which a `style-src` without 'unsafe-inline'
 * allows. Without a family or size the element keeps the stylesheet's.
 */
export function applyFont(element: HTMLElement, family?: string, size?: number): void {
  const css = FONT_FAMILIES.find((entry) => entry.id === family)?.css;
  if (css === undefined) element.style.removeProperty("font-family");
  else element.style.setProperty("font-family", css);
  if (size === undefined) element.style.removeProperty("font-size");
  else element.style.setProperty("font-size", `${size}%`);
}
