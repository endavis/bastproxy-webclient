// Pointer and key input of the Map window, turned into the calls the window acts on. The rules
// are in docs/usage/map-window.md: a plain click goes to a room, Ctrl+click stops, a right-click
// or a long press opens the menu, and a drag, a double click or a press that ended on another
// room is not a click.

import type { Attachment } from "svelte/attachments";

import { isTypingKey } from "../terminal/focus";
import type { Direction } from "./cursor";

/** How long a touch must stay down to open the menu. */
const LONG_PRESS_MS = 500;
/** How far a press may move and still be a click, in pixels. */
const SLOP = { mouse: 4, touch: 10 } as const;

export interface GestureOptions {
  /** A plain click went to a room. */
  ongoto: (uid: string) => void;
  /** Ctrl+click anywhere on the map. */
  onstop: () => void;
  /** A right-click or a long press on a room, at the pointer. */
  onmenu: (uid: string, point: { x: number; y: number }, how: "pointer" | "touch") => void;
  /** ContextMenu or Shift+F10: the menu for the room the keyboard cursor is on. */
  onkeymenu: () => void;
  onmove: (direction: Direction) => void;
  onhome: () => void;
  onenter: () => void;
  /** A printable key: it belongs to the input line. */
  ontype: () => void;
  /** A right-click on the empty map, at the pointer: true when it opened a menu. */
  onspace?: (point: { x: number; y: number }) => boolean;
  /** Shift+Arrow: look further that way (the map moves the other way). */
  onpan?: (direction: Direction) => void;
  /** Page Up (in) or Page Down (out). */
  onzoom?: (steps: number) => void;
  /** True while a menu is open: the press that dismisses it must not go to a room. */
  blocked: () => boolean;
}

interface Press {
  id: number;
  type: string;
  x: number;
  y: number;
  /** The room under the press, if any. */
  uid: string | null;
  moved: boolean;
  /** The press opened the menu as a long press; the click after it is not a goto. */
  long: boolean;
  /** A menu was open when the press began. */
  blocked: boolean;
  /** Ctrl+click already stopped the run (macOS reports it as a context menu). */
  stopped: boolean;
}

const ARROWS: Readonly<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** True for an event from the map's own buttons, which are not part of the drawing. */
function fromControls(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-map-controls]") !== null;
}

function roomUid(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest("g.room, rect.ring")?.getAttribute("data-uid") ?? null;
}

/** Attach the pointer and key handling to the map's surface. */
export function mapGestures(options: GestureOptions): Attachment<HTMLElement> {
  return (surface) => {
    let press: Press | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function cancelTimer(): void {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    }

    function onpointerdown(event: PointerEvent): void {
      if (fromControls(event.target)) {
        press = null;
        cancelTimer();
        return;
      }
      // A second finger is a pinch or a two-finger drag, never a long press or a click.
      if (
        event.pointerType === "touch" &&
        press !== null &&
        press.type === "touch" &&
        press.id !== event.pointerId
      ) {
        press.moved = true;
        cancelTimer();
        return;
      }
      cancelTimer();
      press = {
        id: event.pointerId,
        type: event.pointerType,
        x: event.clientX,
        y: event.clientY,
        uid: event.button === 0 ? roomUid(event.target) : null,
        moved: false,
        long: false,
        blocked: options.blocked(),
        stopped: false,
      };
      const current = press;
      if (event.pointerType === "touch" && current.uid !== null) {
        const uid = current.uid;
        const point = { x: event.clientX, y: event.clientY };
        timer = setTimeout(() => {
          timer = null;
          current.long = true;
          options.onmenu(uid, point, "touch");
        }, LONG_PRESS_MS);
      }
    }

    function onpointermove(event: PointerEvent): void {
      if (press === null || press.id !== event.pointerId || press.moved) return;
      const slop = press.type === "touch" ? SLOP.touch : SLOP.mouse;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > slop) {
        press.moved = true;
        cancelTimer();
      }
    }

    function onpointerend(event: PointerEvent): void {
      if (press === null || press.id !== event.pointerId) return;
      cancelTimer();
      // A cancelled press (the browser took the touch to scroll) is not a click either.
      if (event.type === "pointercancel") press.moved = true;
    }

    function onclick(event: MouseEvent): void {
      const current = press;
      press = null;
      if (fromControls(event.target)) return;
      if (event.ctrlKey) {
        // A Ctrl press that moved the map is a drag, not a stop.
        if (current?.stopped !== true && current?.moved !== true) options.onstop();
        return;
      }
      if (current === null || current.long || current.moved || current.blocked) return;
      if (event.button !== 0 || event.detail > 1) return;
      const uid = roomUid(event.target);
      if (uid !== null && uid === current.uid) options.ongoto(uid);
    }

    function oncontextmenu(event: MouseEvent): void {
      if (fromControls(event.target)) return;
      // macOS reports Ctrl+click as a context menu with the primary button.
      if (event.ctrlKey && event.button === 0) {
        event.preventDefault();
        if (press?.stopped !== true) options.onstop();
        if (press !== null) press.stopped = true;
        return;
      }
      // A long press is handled on its own; the browser's menu for it would cover ours.
      if (press?.type === "touch") {
        event.preventDefault();
        return;
      }
      const uid = roomUid(event.target);
      if (uid === null) {
        if (options.onspace?.({ x: event.clientX, y: event.clientY }) === true) {
          event.preventDefault();
        }
        return;
      }
      event.preventDefault();
      options.onmenu(uid, { x: event.clientX, y: event.clientY }, "pointer");
    }

    function onkeydown(event: KeyboardEvent): void {
      if (event.target !== surface) return;
      if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
        event.preventDefault();
        options.onkeymenu();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const direction = ARROWS[event.key];
      if (direction !== undefined && event.shiftKey && options.onpan !== undefined) {
        event.preventDefault();
        options.onpan(direction);
      } else if (direction !== undefined) {
        event.preventDefault();
        options.onmove(direction);
      } else if (event.key === "Home") {
        event.preventDefault();
        options.onhome();
      } else if (
        (event.key === "PageUp" || event.key === "PageDown") &&
        options.onzoom !== undefined
      ) {
        event.preventDefault();
        options.onzoom(event.key === "PageUp" ? 1 : -1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) options.onenter();
      } else if (isTypingKey(event)) {
        options.ontype();
      }
    }

    surface.addEventListener("pointerdown", onpointerdown);
    surface.addEventListener("pointermove", onpointermove);
    surface.addEventListener("pointerup", onpointerend);
    surface.addEventListener("pointercancel", onpointerend);
    surface.addEventListener("click", onclick);
    surface.addEventListener("contextmenu", oncontextmenu);
    surface.addEventListener("keydown", onkeydown);
    return () => {
      cancelTimer();
      surface.removeEventListener("pointerdown", onpointerdown);
      surface.removeEventListener("pointermove", onpointermove);
      surface.removeEventListener("pointerup", onpointerend);
      surface.removeEventListener("pointercancel", onpointerend);
      surface.removeEventListener("click", onclick);
      surface.removeEventListener("contextmenu", oncontextmenu);
      surface.removeEventListener("keydown", onkeydown);
    };
  };
}
