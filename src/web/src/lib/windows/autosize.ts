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
