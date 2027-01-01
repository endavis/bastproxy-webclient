// Wheel, drag and pinch on the Local Map window, turned into the calls the window acts on. A plain
// wheel zooms and never scrolls the page; Ctrl+wheel stays the browser's. A drag pans once it
// passes the slop, so a click is still a click; two touches zoom.

import type { Attachment } from "svelte/attachments";

import { wheelCounter } from "./panZoom";

/** How far a press may move before it is a drag, in pixels. */
const SLOP = { mouse: 4, touch: 10 } as const;
/** How much the two touches must move apart or together for one zoom step. */
const PINCH_RATIO = 1.25;

export interface PanOptions {
  /** The wheel turned: zoom by this many steps. */
  onwheel: (steps: number) => void;
  /** The map was dragged by this many pixels since the last call. */
  ondrag: (dx: number, dy: number) => void;
  /** Two touches pinched: zoom by this many steps. */
  onpinch: (steps: number) => void;
  /** A drag or a pinch began. */
  onbegin: () => void;
}

export interface PanGestures {
  attach: Attachment<HTMLElement>;
  /** Drop the press in progress, e.g. when it became a long press that opened the menu. */
  cancel: () => void;
}

interface Touch {
  x: number;
  y: number;
}

/** True for an event from the map's own buttons, which are not part of the drawing. */
function fromControls(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-map-controls]") !== null;
}

export function panGestures(options: PanOptions): PanGestures {
  const down = new Map<number, Touch & { type: string }>();
  /** The pointer that is dragging, and where the last drag step ended. */
  let dragging: { id: number; x: number; y: number } | null = null;
  /** Pointers that must not drag any more: their press became something else. */
  const dropped = new Set<number>();
  let pinchBase = 0;
  let pinching = false;
  let surface: HTMLElement | null = null;

  function release(id: number): void {
    try {
      if (surface?.hasPointerCapture(id) === true) surface.releasePointerCapture(id);
    } catch {
      // The pointer is already gone.
    }
  }

  function distance(): number {
    const [a, b] = [...down.values()];
    return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
  }

  function cancel(): void {
    for (const id of down.keys()) dropped.add(id);
    if (dragging !== null) release(dragging.id);
    dragging = null;
    pinching = false;
  }

  const counter = wheelCounter();

  const attach: Attachment<HTMLElement> = (box) => {
    surface = box;

    function onwheel(event: WheelEvent): void {
      if (event.ctrlKey) return;
      event.preventDefault();
      const steps = counter(event.deltaY, event.deltaMode, event.timeStamp);
      if (steps !== 0) options.onwheel(steps);
    }

    function onpointerdown(event: PointerEvent): void {
      if (fromControls(event.target)) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      down.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      if (event.pointerType !== "touch" || down.size !== 2) return;
      // A second touch: the drag becomes a pinch.
      if (dragging !== null) release(dragging.id);
      dragging = null;
      pinching = true;
      // The finger left after the pinch must not start a drag from where it first touched.
      for (const id of down.keys()) dropped.add(id);
      pinchBase = distance();
      options.onbegin();
    }

    function onpointermove(event: PointerEvent): void {
      const held = down.get(event.pointerId);
      if (held === undefined) return;
      if (pinching) {
        held.x = event.clientX;
        held.y = event.clientY;
        const now = distance();
        if (pinchBase > 0 && now > 0) {
          const ratio = now / pinchBase;
          if (ratio >= PINCH_RATIO) {
            pinchBase = now;
            options.onpinch(1);
          } else if (ratio <= 1 / PINCH_RATIO) {
            pinchBase = now;
            options.onpinch(-1);
          }
        }
        return;
      }
      if (dropped.has(event.pointerId) || down.size !== 1) return;
      if (dragging === null) {
        const slop = held.type === "touch" ? SLOP.touch : SLOP.mouse;
        if (Math.hypot(event.clientX - held.x, event.clientY - held.y) <= slop) return;
        // The drag carries the whole movement since the press, not only what is left after the slop.
        dragging = { id: event.pointerId, x: held.x, y: held.y };
        try {
          box.setPointerCapture(event.pointerId);
        } catch {
          // A pointer the browser no longer knows: the drag still works inside the box.
        }
        options.onbegin();
      }
      if (dragging.id !== event.pointerId) return;
      options.ondrag(event.clientX - dragging.x, event.clientY - dragging.y);
      dragging = { id: dragging.id, x: event.clientX, y: event.clientY };
    }

    function onpointerend(event: PointerEvent): void {
      down.delete(event.pointerId);
      dropped.delete(event.pointerId);
      if (dragging?.id === event.pointerId) {
        release(event.pointerId);
        dragging = null;
      }
      if (down.size < 2) pinching = false;
    }

    box.addEventListener("wheel", onwheel, { passive: false });
    box.addEventListener("pointerdown", onpointerdown);
    box.addEventListener("pointermove", onpointermove);
    box.addEventListener("pointerup", onpointerend);
    box.addEventListener("pointercancel", onpointerend);
    return () => {
      box.removeEventListener("wheel", onwheel);
      box.removeEventListener("pointerdown", onpointerdown);
      box.removeEventListener("pointermove", onpointermove);
      box.removeEventListener("pointerup", onpointerend);
      box.removeEventListener("pointercancel", onpointerend);
      cancel();
      down.clear();
      dropped.clear();
      surface = null;
    };
  };

  return { attach, cancel };
}
