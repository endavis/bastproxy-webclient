/**
 * One CSS pixel of slack for a fractional `devicePixelRatio`. Layout snaps to device pixels, so a
 * section set to the ceiling of the max-content width can lay out a fraction narrower than the
 * content; every `pre-wrap` line then wraps, a scrollbar appears and the width never re-fits.
 * At an integer ratio the ceiling is exact, so no slack is added.
 */
function snapSlack(): number {
  return Number.isInteger(window.devicePixelRatio) ? 0 : 1;
}

/**
 * The width a window needs to show its body without wrapping or scrolling sideways: the body's
 * max-content width plus the body's vertical scrollbar and the section's border. The width is
 * set through the CSSOM, which a `style-src` without 'unsafe-inline' allows, and removed again
 * before returning.
 */
export function measureWidth(section: HTMLElement, body: HTMLElement): number {
  const scrollbar = body.offsetWidth - body.clientWidth;
  const border = section.offsetWidth - section.clientWidth;
  body.style.setProperty("width", "max-content");
  try {
    return Math.ceil(body.getBoundingClientRect().width) + scrollbar + border + snapSlack();
  } finally {
    body.style.removeProperty("width");
  }
}

/** The width of a bar at its max-content width, plus the section's border and the snap slack. */
function measureBar(section: HTMLElement, bar: HTMLElement): number {
  const border = section.offsetWidth - section.clientWidth;
  bar.style.setProperty("width", "max-content");
  try {
    return Math.ceil(bar.getBoundingClientRect().width) + border + snapSlack();
  } finally {
    bar.style.removeProperty("width");
  }
}

/**
 * The width a window needs to show its title bar without cutting the title or wrapping the
 * buttons: the bar's max-content width plus the section's border. It is set through the CSSOM
 * and removed again before returning.
 */
export function measureTitleWidth(section: HTMLElement, title: HTMLElement): number {
  return measureBar(section, title);
}

/**
 * The width a window needs to show every tab label without a scrollbar under the tab bar: the
 * bar's max-content width (its padding included, and the tabs' own `nowrap` labels) plus the
 * section's border. It is set through the CSSOM and removed again before returning.
 */
export function measureTabsWidth(section: HTMLElement, tabs: HTMLElement): number {
  return measureBar(section, tabs);
}

/**
 * The height a window needs to show its body without scrolling, at the width it has now: the
 * body's content height plus everything else in the section (titlebar, tabs, border). The body
 * normally flexes to the section's height, so it is measured with `flex: none`, which lets it
 * take its content height; `scrollHeight` is not used because it cannot shrink below the box.
 * The property is set through the CSSOM and removed again before returning.
 *
 * `offsetHeight` rounds, so the chrome taken from it can be up to 0.5px short, and a body short
 * by a sub-pixel gets a vertical scrollbar that `scrollHeight` hides (it reads equal to
 * `clientHeight`). The chrome is therefore also taken from the fractional rects, and the larger
 * of the two results wins.
 */
export function measureHeight(section: HTMLElement, body: HTMLElement): number {
  const chrome = section.offsetHeight - body.offsetHeight;
  const exactChrome = section.getBoundingClientRect().height - body.getBoundingClientRect().height;
  body.style.setProperty("flex", "none");
  try {
    const content = body.getBoundingClientRect().height;
    return Math.max(Math.ceil(content) + chrome, Math.ceil(content + exactChrome));
  } finally {
    body.style.removeProperty("flex");
  }
}
