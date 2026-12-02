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

/** An item in the window menu; the same shape the shell's menu takes. */
interface FontItem {
  label: string;
  select: () => void;
  checked?: boolean;
}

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
 * The menu items for a window's font. Items that do not apply are left out: Larger at the
 * maximum, Smaller at the minimum, Default font when nothing is set.
 */
export function fontItems(font: WindowFont, onfont: (change: WindowFont) => void): FontItem[] {
  const size = font.fontSize ?? DEFAULT_SIZE;
  const items: FontItem[] = [
    {
      label: "Font: Default",
      checked: font.fontFamily === undefined,
      select: () => {
        onfont({ fontFamily: undefined });
      },
    },
    ...FONT_FAMILIES.map((family) => ({
      label: `Font: ${family.label}`,
      checked: font.fontFamily === family.id,
      select: () => {
        onfont({ fontFamily: family.id });
      },
    })),
  ];
  if (size < MAX_SIZE) {
    items.push({
      label: "Larger font",
      select: () => {
        onfont({ fontSize: Math.min(MAX_SIZE, size + SIZE_STEP) });
      },
    });
  }
  if (size > MIN_SIZE) {
    items.push({
      label: "Smaller font",
      select: () => {
        onfont({ fontSize: Math.max(MIN_SIZE, size - SIZE_STEP) });
      },
    });
  }
  if (font.fontFamily !== undefined || font.fontSize !== undefined) {
    items.push({
      label: "Default font",
      select: () => {
        onfont({ fontFamily: undefined, fontSize: undefined });
      },
    });
  }
  return items;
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
