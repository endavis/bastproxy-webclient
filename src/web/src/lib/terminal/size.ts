export interface GridSize {
  cols: number;
  rows: number;
}

/**
 * How many characters and lines fit in a box, given the measured size of one character.
 * Never less than one of each; a character with no size (not laid out yet) gives null.
 */
export function gridSize(
  boxWidth: number,
  boxHeight: number,
  charWidth: number,
  lineHeight: number,
): GridSize | null {
  if (!(charWidth > 0) || !(lineHeight > 0)) return null;
  return {
    cols: Math.max(1, Math.floor(boxWidth / charWidth)),
    rows: Math.max(1, Math.floor(boxHeight / lineHeight)),
  };
}
