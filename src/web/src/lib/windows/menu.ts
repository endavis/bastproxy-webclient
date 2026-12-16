import { prependUnique, type MenuAction, type MenuGroup, type MenuItem } from "../menu/items";

import {
  colorMenu,
  transparencyMenu,
  type ColorHandlers,
  type ColorPart,
  type Transparency,
  type WindowColors,
} from "./colors";
import { fontMenu, type WindowFont } from "./font";

/** A checkable setting: its current value and what runs to flip it. */
interface Toggle {
  on: boolean;
  toggle: () => void;
}

export interface WindowMenuInput {
  /** The view's own items; they come first, and one whose label is a built-in group is dropped. */
  plugin: readonly MenuItem[];
  front?: (() => void) | undefined;
  back?: (() => void) | undefined;
  /** Show the window in its own browser tab; the last entry of the Layer group. */
  popOut?: (() => void) | undefined;
  /** Bring a popped-out window back to the main page; the popped page's Layer entry. */
  popIn?: (() => void) | undefined;
  autoOpen?: Toggle | undefined;
  autoSize?: Toggle | undefined;
  font?:
    | { value: WindowFont; change: (change: WindowFont) => void; base?: number | undefined }
    | undefined;
  color?:
    { colors: WindowColors; drawn: ReadonlySet<ColorPart>; handlers: ColorHandlers } | undefined;
  transparency?:
    | { value: Transparency | undefined; change: (value: Transparency | undefined) => void }
    | undefined;
  /** Open the Appearance dialog on this window; the last entry of the Appearance group. */
  customize?: (() => void) | undefined;
  /** Copy the current tab's text to the clipboard; the last entry of the menu. */
  copyText?: (() => void) | undefined;
}

function group(label: string, items: readonly MenuItem[]): MenuGroup[] {
  return items.length === 0 ? [] : [{ label, items }];
}

function action(label: string, run: (() => void) | undefined): MenuAction[] {
  return run === undefined ? [] : [{ label, select: run }];
}

function check(label: string, setting: Toggle | undefined): MenuAction[] {
  return setting === undefined ? [] : [{ label, checked: setting.on, select: setting.toggle }];
}

/**
 * A window's menu: the plugin's items, then the Layer, Auto and Appearance groups and the Copy text action. An entry shows
 * only when its handler is given and a group with no entries is left out, so a window with
 * nothing to offer has an empty menu.
 */
export function windowMenu(input: WindowMenuInput): readonly MenuItem[] {
  const builtin: MenuItem[] = [
    ...group("Layer", [
      ...action("Send to front", input.front),
      ...action("Send to back", input.back),
      ...action("Pop out", input.popOut),
      ...action("Return to main page", input.popIn),
    ]),
    ...group("Auto", [
      ...check("Auto open/hide", input.autoOpen),
      ...check("Auto size", input.autoSize),
    ]),
    ...group("Appearance", [
      ...(input.font === undefined
        ? []
        : [fontMenu(input.font.value, input.font.change, input.font.base)]),
      ...(input.color === undefined
        ? []
        : [colorMenu(input.color.colors, input.color.drawn, input.color.handlers)]),
      ...(input.transparency === undefined
        ? []
        : [transparencyMenu(input.transparency.value, input.transparency.change)]),
      ...action("Customize...", input.customize),
    ]),
    ...action("Copy text", input.copyText),
  ];
  return prependUnique(input.plugin, builtin);
}
