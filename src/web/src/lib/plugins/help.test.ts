import { describe, expect, it } from "vitest";

import { helpBlocks, inlineCode } from "./help";

describe("helpBlocks", () => {
  it("makes a paragraph of each blank-line separated chunk and keeps its line breaks", () => {
    expect(helpBlocks("one\ntwo\n\nthree")).toEqual([
      { kind: "paragraph", text: "one\ntwo" },
      { kind: "paragraph", text: "three" },
    ]);
  });

  it("has no blocks for empty text", () => {
    expect(helpBlocks("")).toEqual([]);
    expect(helpBlocks(" \n\n")).toEqual([]);
  });

  it("starts headings at h3 and stops at h6", () => {
    expect(helpBlocks("# One\n## Two\n#### Four")).toEqual([
      { kind: "heading", level: 3, text: "One" },
      { kind: "heading", level: 4, text: "Two" },
      { kind: "heading", level: 6, text: "Four" },
    ]);
  });

  it("does not take a command name starting with # for a heading", () => {
    expect(helpBlocks("#bp.core.help list")).toEqual([
      { kind: "paragraph", text: "#bp.core.help list" },
    ]);
  });

  it("reads - and * lines as a list, joining a continued item", () => {
    expect(helpBlocks("intro\n- a\n* b\n  more of b\nafter")).toEqual([
      { kind: "paragraph", text: "intro" },
      { kind: "list", items: ["a", "b more of b"] },
      { kind: "paragraph", text: "after" },
    ]);
  });

  it("reads fenced and indented code as code", () => {
    expect(helpBlocks("```\nx = 1\n\ny = 2\n```\ntext\n\n    indented\n    more")).toEqual([
      { kind: "code", text: "x = 1\n\ny = 2" },
      { kind: "paragraph", text: "text" },
      { kind: "code", text: "indented\nmore" },
    ]);
  });

  it("reads CRLF text", () => {
    expect(helpBlocks("a\r\n\r\nb")).toHaveLength(2);
  });
});

describe("inlineCode", () => {
  it("splits at backticks", () => {
    expect(inlineCode("use `set` now")).toEqual([
      { text: "use ", code: false },
      { text: "set", code: true },
      { text: " now", code: false },
    ]);
  });

  it("leaves a line with an unmatched backtick as plain text", () => {
    expect(inlineCode("a ` b")).toEqual([{ text: "a ` b", code: false }]);
  });

  it("is plain text with no backticks", () => {
    expect(inlineCode("plain")).toEqual([{ text: "plain", code: false }]);
  });
});
