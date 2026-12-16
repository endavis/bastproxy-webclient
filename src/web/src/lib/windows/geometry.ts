import type { WindowPosition } from "../protocol/windowActions";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

const MIN_WIDTH = 160;
const MIN_HEIGHT = 80;
export const STEP = 10;

const DEFAULT_WIDTH = 320;
const DEFAULT_HEIGHT = 240;
const CASCADE = 24;
const TOP = 40;

/** Make the rect fit inside the viewport: at least the minimum size, at most the viewport. */
export function clampRect(rect: Rect, viewport: Viewport): Rect {
  const width = Math.max(MIN_WIDTH, Math.min(rect.width, viewport.width));
  const height = Math.max(MIN_HEIGHT, Math.min(rect.height, viewport.height));
  const x = Math.max(0, Math.min(rect.x, viewport.width - width));
  const y = Math.max(0, Math.min(rect.y, viewport.height - height));
  return { x, y, width, height };
}

/**
 * Where a new window opens: right-aligned, each one already open shifted down and left. A window
 * that needs more room than the default passes its own `size`; the viewport still limits it.
 */
export function defaultRect(
  openCount: number,
  viewport: Viewport,
  size: { width: number; height: number } = { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT },
): Rect {
  const { width, height } = size;
  return clampRect(
    {
      x: viewport.width - width - 16 - openCount * CASCADE,
      y: TOP + openCount * CASCADE,
      width,
      height,
    },
    viewport,
  );
}

/** The rect moved to an anchor of the viewport, keeping its size, then fitted inside it. */
export function anchorRect(rect: Rect, anchor: WindowPosition, viewport: Viewport): Rect {
  const fitted = clampRect(rect, viewport);
  const spareX = viewport.width - fitted.width;
  const spareY = viewport.height - fitted.height;
  const x = anchor.endsWith("left") ? 0 : anchor.endsWith("right") ? spareX : spareX / 2;
  const y = anchor.startsWith("top") ? 0 : anchor.startsWith("bottom") ? spareY : spareY / 2;
  return clampRect({ ...fitted, x, y }, viewport);
}

export function moveBy(rect: Rect, dx: number, dy: number, viewport: Viewport): Rect {
  return clampRect({ ...rect, x: rect.x + dx, y: rect.y + dy }, viewport);
}

export function resizeBy(rect: Rect, dw: number, dh: number, viewport: Viewport): Rect {
  return clampRect({ ...rect, width: rect.width + dw, height: rect.height + dh }, viewport);
}

/** Set the width, then fit the rect inside the viewport; x moves left near the right edge. */
export function fitWidth(rect: Rect, width: number, viewport: Viewport): Rect {
  return clampRect({ ...rect, width }, viewport);
}

/** Set the height, then fit the rect inside the viewport; y moves up near the bottom edge. */
export function fitHeight(rect: Rect, height: number, viewport: Viewport): Rect {
  return clampRect({ ...rect, height }, viewport);
}

/**
 * Write the rect to the element. This is the only place that writes styles: it goes through the
 * CSSOM, which a `style-src` without 'unsafe-inline' allows, unlike a style attribute. A shaded
 * window has no height of its own: it is as tall as its titlebar.
 */
export function applyRect(element: HTMLElement, rect: Rect, shaded = false): void {
  element.style.setProperty("left", `${rect.x}px`);
  element.style.setProperty("top", `${rect.y}px`);
  element.style.setProperty("width", `${rect.width}px`);
  if (shaded) element.style.removeProperty("height");
  else element.style.setProperty("height", `${rect.height}px`);
}
