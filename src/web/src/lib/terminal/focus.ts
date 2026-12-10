// Keeps the keyboard on the input line unless the user is selecting text or using another control.

import type { Attachment } from "svelte/attachments";

let registered: HTMLInputElement | null = null;

/** True for a key that types a character: one character, no Ctrl, Cmd or Alt (AltGr is typing). */
export function isTypingKey(event: KeyboardEvent): boolean {
  if ([...event.key].length !== 1) return false;
  if (event.getModifierState("AltGraph")) return true;
  return !(event.ctrlKey || event.metaKey || event.altKey);
}

/** True when the user has text selected anywhere in the page. */
export function hasSelection(): boolean {
  const selection = window.getSelection();
  return selection !== null && !selection.isCollapsed && selection.toString() !== "";
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.closest("[contenteditable]:not([contenteditable=false])") !== null
  );
}

/** True when the target is a control the user types into, so a click on it must keep its focus. */
export function takesText(target: EventTarget | null): boolean {
  return isEditable(target);
}

/** True when the target already handles key presses (a text control, a button or a link). */
export function takesKeys(target: EventTarget | null): boolean {
  return (
    isEditable(target) ||
    target instanceof HTMLButtonElement ||
    (target instanceof HTMLAnchorElement && target.hasAttribute("href"))
  );
}

/** True when the target is the input line. */
export function isInputLine(target: EventTarget | null): boolean {
  return registered !== null && target === registered;
}

/** True when the target is inside a region that keeps its own focus (the menu bar, a dialog). */
export function ownsFocus(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-owns-focus]") !== null;
}

/** True when a dialog or a menu is open. */
export function overlayOpen(): boolean {
  return document.querySelector('dialog[open], [role="menu"]') !== null;
}

/**
 * Return focus to the input line, unless there is none, it is disabled, focused, text is selected or an overlay is open.
 * With `ignoreSelection` a selection does not stop it (a typed key or a returning tab); the selection stays.
 */
export function focusInput(options: { ignoreSelection?: boolean } = {}): void {
  const input = registered;
  if (
    input === null ||
    overlayOpen() ||
    input.disabled ||
    document.activeElement === input ||
    (options.ignoreSelection !== true && hasSelection())
  ) {
    return;
  }
  input.focus();
}

function onclick(event: MouseEvent): void {
  if (event.button !== 0 || ownsFocus(event.target) || takesText(event.target)) return;
  focusInput();
}

function onkeydown(event: KeyboardEvent): void {
  if (
    event.defaultPrevented ||
    !isTypingKey(event) ||
    ownsFocus(event.target) ||
    takesKeys(event.target)
  ) {
    return;
  }
  focusInput({ ignoreSelection: true });
}

function onwindowfocus(): void {
  focusInput({ ignoreSelection: true });
}

function onvisibilitychange(): void {
  if (document.visibilityState === "visible") focusInput({ ignoreSelection: true });
}

/** Svelte attachment for the input line: focus it now and after a click, a typed key elsewhere or the tab returning. */
export const keepFocus: Attachment<HTMLInputElement> = (element) => {
  registered = element;
  focusInput();
  document.addEventListener("click", onclick);
  document.addEventListener("keydown", onkeydown);
  window.addEventListener("focus", onwindowfocus);
  document.addEventListener("visibilitychange", onvisibilitychange);
  return () => {
    document.removeEventListener("click", onclick);
    document.removeEventListener("keydown", onkeydown);
    window.removeEventListener("focus", onwindowfocus);
    document.removeEventListener("visibilitychange", onvisibilitychange);
    if (registered === element) registered = null;
  };
};
