// Reads a window body's visible text as plain text for the Copy text menu action.

/** Elements that start and end a line. */
const BLOCKS: ReadonlySet<string> = new Set([
  "DIV",
  "P",
  "PRE",
  "SECTION",
  "FORM",
  "FIELDSET",
  "UL",
  "OL",
  "LI",
  "DL",
  "DT",
  "DD",
  "DETAILS",
  "SUMMARY",
  "TABLE",
  "THEAD",
  "TBODY",
  "TFOOT",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Elements that carry no text the user reads. */
const SKIPPED: ReadonlySet<string> = new Set([
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "SCRIPT",
  "STYLE",
  "COLGROUP",
]);

function skipped(el: Element): boolean {
  return (
    SKIPPED.has(el.tagName) ||
    // A tooltip of an svg shape: it is read on hover, and the shape's own text is already there.
    (el.tagName === "title" && el.namespaceURI === SVG_NAMESPACE) ||
    el.getAttribute("role") === "tablist" ||
    el.hasAttribute("aria-live") ||
    el.hasAttribute("hidden") ||
    el.getAttribute("aria-hidden") === "true"
  );
}

class Collector {
  readonly lines: string[] = [];
  private current = "";

  /** Ends the line being built; an empty one is kept only when forced. */
  flush(force = false): void {
    if (force || this.current !== "") this.lines.push(this.current);
    this.current = "";
  }

  add(text: string): void {
    this.current += text;
  }

  children(parent: Element, pre: boolean): void {
    for (const child of Array.from(parent.childNodes)) this.node(child, parent, pre);
  }

  private node(node: Node, parent: Element, pre: boolean): void {
    if (node.nodeType === Node.TEXT_NODE) {
      this.text(node.textContent ?? "", parent, pre);
    } else if (node instanceof Element && !skipped(node)) {
      this.element(node, pre);
    }
  }

  private text(text: string, parent: Element, pre: boolean): void {
    if (text.trim() === "" && BLOCKS.has(parent.tagName) && !parent.classList.contains("line")) {
      return;
    }
    if (!pre) {
      this.add(text);
      return;
    }
    const parts = text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) this.flush(true);
      this.add(part);
    });
  }

  private element(el: Element, pre: boolean): void {
    const tag = el.tagName;
    if (tag === "BR") {
      this.flush(true);
    } else if (tag === "TR") {
      this.flush();
      this.lines.push(row(el));
    } else if (el.classList.contains("line")) {
      this.flush();
      this.children(el, pre);
      this.flush(true);
    } else if (tag === "DETAILS" && !(el as HTMLDetailsElement).open) {
      this.flush();
      for (const child of Array.from(el.children)) {
        if (child.tagName === "SUMMARY" && !skipped(child)) this.element(child, pre);
      }
      this.flush();
    } else if (BLOCKS.has(tag)) {
      this.flush();
      this.children(el, pre || tag === "PRE");
      this.flush();
    } else {
      this.children(el, pre);
    }
  }
}

/** A table row as one line: each cell's own lines joined by a space, the cells by a tab. */
function row(tr: Element): string {
  const cells: string[] = [];
  for (const cell of Array.from(tr.children)) {
    if (skipped(cell)) continue;
    const inner = new Collector();
    inner.children(cell, false);
    inner.flush();
    cells.push(inner.lines.join(" "));
  }
  return cells.join("\t");
}

/**
 * The plain text of a window body, lines joined by a newline with none at the end. Whitespace in
 * text is kept, colours and markup are dropped, and a table row is one line with its cells
 * separated by a tab. Controls, the tab bar and live regions are left out.
 */
export function windowText(root: Element): string {
  const collector = new Collector();
  collector.children(root, false);
  collector.flush();
  return collector.lines.join("\n");
}
