/** Where a menu's top-level list sits when its default placement would run off the viewport. */

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Placement {
  /** Open on the other horizontal side of the button than the alignment says. */
  flipX: boolean;
  /** Open upward from the button instead of downward. */
  flipY: boolean;
  /**
   * Set when neither side fits: the list's offset in pixels from its button's left edge that puts
   * the list at the viewport's left edge. Null when no pin is needed.
   */
  pinLeft: number | null;
}

export const NO_PLACEMENT: Placement = { flipX: false, flipY: false, pinLeft: null };

/**
 * Decide how to place a top-level list, given where it landed in its default placement (`list`),
 * where its button is, and the viewport size. A list that fits neither side of the button is
 * pinned to the viewport's left edge rather than flipped back and forth.
 */
export function placeTopLevel(
  list: Box,
  button: Box,
  viewport: { width: number; height: number },
  align: "start" | "end",
): Placement {
  const width = list.right - list.left;
  let flipX = false;
  let pinLeft: number | null = null;
  if (width > viewport.width) {
    pinLeft = -button.left;
  } else if (align === "end" && list.left < 0) {
    if (button.left + width > viewport.width) pinLeft = -button.left;
    else flipX = true;
  } else if (align === "start" && list.right > viewport.width) {
    if (button.right - width < 0) pinLeft = -button.left;
    else flipX = true;
  }
  // Open upward only when the room above the button is the bigger of the two.
  const flipY = list.bottom > viewport.height && button.top > viewport.height - button.bottom;
  return { flipX, flipY, pinLeft };
}

/**
 * Where a list opened at a point sits: it opens right and down from the point, shifted left or
 * up as far as it takes to fit inside the viewport, and never starts left of or above it.
 */
export function placeAtPoint(
  list: Box,
  point: { x: number; y: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const width = list.right - list.left;
  const height = list.bottom - list.top;
  return {
    left: Math.max(0, Math.min(point.x, viewport.width - width)),
    top: Math.max(0, Math.min(point.y, viewport.height - height)),
  };
}
