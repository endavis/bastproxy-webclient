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
    return Math.ceil(body.getBoundingClientRect().width) + scrollbar + border;
  } finally {
    body.style.removeProperty("width");
  }
}

/**
 * The width a window needs to show its title bar without cutting the title or wrapping the
 * buttons: the bar's max-content width plus the section's border. It is set through the CSSOM
 * and removed again before returning.
 */
export function measureTitleWidth(section: HTMLElement, title: HTMLElement): number {
  const border = section.offsetWidth - section.clientWidth;
  title.style.setProperty("width", "max-content");
  try {
    return Math.ceil(title.getBoundingClientRect().width) + border;
  } finally {
    title.style.removeProperty("width");
  }
}

/**
 * The height a window needs to show its body without scrolling, at the width it has now: the
 * body's content height plus everything else in the section (titlebar, tabs, border). The body
 * normally flexes to the section's height, so it is measured with `flex: none`, which lets it
 * take its content height; `scrollHeight` is not used because it cannot shrink below the box.
 * The property is set through the CSSOM and removed again before returning.
 */
export function measureHeight(section: HTMLElement, body: HTMLElement): number {
  const chrome = section.offsetHeight - body.offsetHeight;
  body.style.setProperty("flex", "none");
  try {
    return Math.ceil(body.getBoundingClientRect().height) + chrome;
  } finally {
    body.style.removeProperty("flex");
  }
}
