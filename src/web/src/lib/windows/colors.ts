import type { MenuAction, MenuGroup } from "../menu/items";
import { pickText } from "../view/contrast";

/** The parts of a window a user can colour; storage holds these ids. */
export const COLOR_PARTS = [
  { id: "background", label: "Background", fallback: "#1a1a1a" },
  { id: "text", label: "Text", fallback: "#e5e5e5" },
  { id: "border", label: "Border", fallback: "#888888" },
  { id: "title", label: "Title bar", fallback: "#1e2433" },
  { id: "buttons", label: "Title buttons", fallback: "#e5e5e5" },
  { id: "tabs", label: "Tabs", fallback: "#161b27" },
  { id: "links", label: "Links", fallback: "#8fb4ff" },
  { id: "header", label: "Table header", fallback: "#1e2433" },
  { id: "cells", label: "Cell borders", fallback: "#3a4560" },
] as const;

export type ColorPart = (typeof COLOR_PARTS)[number]["id"];

/** The colours chosen for a window, `#rrggbb` by part; a part not listed has the default. */
export type WindowColors = Partial<Record<ColorPart, string>>;

/** A change to a window's colours: a part set to `undefined` goes back to the default. */
export type ColorChange = Partial<Record<ColorPart, string | undefined>>;

/**
 * How much of the background shows through, in percent; absent when not set. `0` is explicitly
 * opaque, so a window can opt out of a global value.
 */
export type Transparency = 0 | 10 | 25 | 50 | 75;

const TRANSPARENCIES: readonly Transparency[] = [0, 10, 25, 50, 75];

/** The window's own background and tab bar, the colours the fade starts from. */
const BACKGROUND = "#1a1a1a";
const TAB_BAR = "#161b27";

const HEX = /^#[0-9a-fA-F]{6}$/;

function isColorPart(value: string): value is ColorPart {
  return COLOR_PARTS.some((part) => part.id === value);
}

/** Whether the value is a `#rrggbb` colour. */
export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

export function isTransparency(value: unknown): value is Transparency {
  return TRANSPARENCIES.some((step) => step === value);
}

/**
 * The colours of an untrusted value: known parts with a `#rrggbb` value, lower-cased. Anything
 * else is dropped, and an empty result is `undefined`.
 */
export function parseColors(value: unknown): WindowColors | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const kept: WindowColors = {};
  for (const [key, colour] of Object.entries(value)) {
    if (isColorPart(key) && isHexColor(colour)) kept[key] = colour.toLowerCase();
  }
  return Object.keys(kept).length === 0 ? undefined : kept;
}

/** The colours after a change: set parts replace, cleared parts go; `undefined` when none remain. */
export function mergeColors(
  colors: WindowColors | undefined,
  change: ColorChange | null,
): WindowColors | undefined {
  if (change === null) return undefined;
  const next: ColorChange = { ...colors, ...change };
  return parseColors(next);
}

/** What the picker starts on for a part with no colour set. */
export function defaultColor(part: ColorPart): string {
  return COLOR_PARTS.find((entry) => entry.id === part)?.fallback ?? BACKGROUND;
}

export interface ColorHandlers {
  /** Open the colour picker for a part. Must run the picker synchronously from the click. */
  choose: (part: ColorPart) => void;
  /** Put a part back to its default. */
  clear: (part: ColorPart) => void;
  /** Make this window's colours the global defaults; without it the item is left out. */
  makeGlobal?: (() => void) | undefined;
  /** Clear every colour of this window. */
  reset: () => void;
}

/**
 * The window's Color group: one submenu per part drawn (Choose... and, when a colour is set,
 * Default), then Make these the global defaults and Reset all colours after a separator.
 */
export function colorMenu(
  colors: WindowColors,
  drawn: ReadonlySet<ColorPart>,
  handlers: ColorHandlers,
): MenuGroup {
  const parts: MenuGroup[] = COLOR_PARTS.filter((part) => drawn.has(part.id)).map((part) => {
    const current = colors[part.id];
    const items: MenuAction[] = [
      {
        label: "Choose...",
        select: () => {
          handlers.choose(part.id);
        },
      },
    ];
    if (current !== undefined) {
      items.push({
        label: "Default",
        select: () => {
          handlers.clear(part.id);
        },
      });
    }
    return { label: `${part.label} – Currently: ${current ?? "Default"}`, items };
  });
  const tail: MenuAction[] = [];
  if (handlers.makeGlobal !== undefined) {
    const makeGlobal = handlers.makeGlobal;
    tail.push({ label: "Make these the global defaults", select: makeGlobal });
  }
  tail.push({ label: "Reset all colours", select: handlers.reset });
  const first = tail[0];
  if (first !== undefined) tail[0] = { ...first, separatorBefore: true };
  return { label: "Color", items: [...parts, ...tail] };
}

/** The window's Transparency group: Default (the global value), Opaque and the steps, the current one checked. */
export function transparencyMenu(
  current: Transparency | undefined,
  onchange: (value: Transparency | undefined) => void,
): MenuGroup {
  return {
    label: "Transparency",
    items: [
      {
        label: "Default",
        checked: current === undefined,
        select: () => {
          onchange(undefined);
        },
      },
      ...TRANSPARENCIES.map((step) => ({
        label: step === 0 ? "Opaque" : `${String(step)}%`,
        checked: current === step,
        select: () => {
          onchange(step);
        },
      })),
    ],
  };
}

/**
 * The parts the window draws now. Background, Text, Border, Title bar and Title buttons always
 * show; the rest only when the body has what they colour.
 */
export function drawnParts(body: ParentNode | undefined, tabbed: boolean): Set<ColorPart> {
  const drawn = new Set<ColorPart>(["background", "text", "border", "title", "buttons"]);
  if (body === undefined) return drawn;
  if (tabbed || body.querySelector('[role="tablist"]') !== null) drawn.add("tabs");
  if (body.querySelector(".link") !== null) drawn.add("links");
  if (body.querySelector("table") !== null) {
    drawn.add("header");
    drawn.add("cells");
  }
  return drawn;
}

/** `rgba()` of a `#rrggbb` colour that lets `percent` of what is behind it show through. */
function fade(colour: string, percent: number): string {
  const red = parseInt(colour.slice(1, 3), 16);
  const green = parseInt(colour.slice(3, 5), 16);
  const blue = parseInt(colour.slice(5, 7), 16);
  return `rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(1 - percent / 100)})`;
}

function set(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) element.style.removeProperty(name);
  else element.style.setProperty(name, value);
}

/**
 * Write the colours to the element as `--window-*` custom properties through the CSSOM, which a
 * `style-src` without 'unsafe-inline' allows. The stylesheets read them with today's colours as
 * fallbacks. Title bar, Tabs and Table header also get a text colour of the best contrast.
 * Transparency fades the background (and the tab bar when it has no colour of its own); text,
 * title bar and borders stay solid.
 */
export function applyColors(
  element: HTMLElement,
  colors: WindowColors | undefined,
  transparency: Transparency | undefined,
): void {
  const chosen = colors ?? {};
  const background = chosen.background;
  const faded = transparency !== undefined && transparency > 0;
  if (faded) set(element, "--window-bg", fade(background ?? BACKGROUND, transparency));
  else set(element, "--window-bg", background);
  set(
    element,
    "--window-tabbar-fade",
    faded && chosen.tabs === undefined ? fade(TAB_BAR, transparency) : undefined,
  );
  set(element, "--window-text", chosen.text);
  set(element, "--window-border", chosen.border);
  set(element, "--window-title-bg", chosen.title);
  set(
    element,
    "--window-title-text",
    chosen.title === undefined ? undefined : pickText(chosen.title),
  );
  set(element, "--window-buttons", chosen.buttons);
  set(element, "--window-tabs-bg", chosen.tabs);
  set(element, "--window-tabs-text", chosen.tabs === undefined ? undefined : pickText(chosen.tabs));
  set(element, "--window-link", chosen.links);
  set(element, "--window-th-bg", chosen.header);
  set(
    element,
    "--window-th-text",
    chosen.header === undefined ? undefined : pickText(chosen.header),
  );
  set(element, "--window-cell-border", chosen.cells);
}
