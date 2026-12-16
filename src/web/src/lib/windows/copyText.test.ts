import { describe, expect, it } from "vitest";

import { windowText } from "./copyText";

function textOf(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return windowText(doc.body.firstElementChild ?? doc.body);
}

describe("windowText", () => {
  it("keeps one line per .line, blank lines, tabs and spaces, and drops colours", () => {
    expect(
      textOf(
        `<div class="line"><span style="color:red">  red\ttab</span> plain</div>` +
          `<div class="line"></div><div class="line">last</div>`,
      ),
    ).toBe("  red\ttab plain\n\nlast");
  });

  it("ignores the whitespace a template leaves between blocks", () => {
    expect(textOf(`\n  <div class="line">a</div>\n  <div class="line">b</div>\n`)).toBe("a\nb");
  });

  it("joins inline runs and breaks on br and blocks", () => {
    expect(textOf(`<p>one <b>two</b> three<br>four</p><p>five</p>`)).toBe(
      "one two three\nfour\nfive",
    );
  });

  it("writes a table row as one line with tab-separated cells", () => {
    expect(
      textOf(
        `<table><thead><tr><th>Job</th><th>State</th></tr></thead>
         <tbody><tr><td>build</td><td><div class="line">ok</div><div class="line">fast</div></td></tr></tbody></table>`,
      ),
    ).toBe("Job\tState\nbuild\tok fast");
  });

  it("gives only the summary of a closed details and everything of an open one", () => {
    const body = `<summary>Head</summary><div class="line">hidden body</div>`;
    expect(textOf(`<details>${body}</details>`)).toBe("Head");
    expect(textOf(`<details open>${body}</details>`)).toBe("Head\nhidden body");
  });

  it("skips the tab bar, live regions, hidden nodes and form controls", () => {
    expect(
      textOf(
        `<div role="tablist"><button>Tab</button></div><span aria-live="polite">Copied</span>` +
          `<div hidden>h</div><div aria-hidden="true">x</div><textarea>area</textarea>` +
          `<input value="in"><select><option>o</option></select>` +
          `<script>1</script><style>a{}</style><div class="line">kept</div>`,
      ),
    ).toBe("kept");
  });

  it("handles lists and definition lists", () => {
    expect(textOf(`<ul><li>a</li><li>b</li></ul><dl><dt>k</dt><dd>v</dd></dl>`)).toBe("a\nb\nk\nv");
  });

  it("splits preformatted text on newlines", () => {
    expect(textOf(`<pre>a\n  b</pre>`)).toBe("a\n  b");
  });

  it("is empty for an empty body", () => {
    expect(textOf("")).toBe("");
  });
});
