import { describe, expect, it } from "vitest";

import {
  neighbourTab,
  pickActive,
  pickTab,
  sameTabs,
  savedTab,
  visibleTabs,
  type WindowTab,
} from "./tabs";

const declared: WindowTab[] = [
  { id: "one", label: "First" },
  { id: "two", label: "Second" },
];

describe("savedTab", () => {
  it("matches a saved id", () => {
    expect(savedTab(declared, "two")).toBe("two");
  });

  it("matches a legacy saved label to the tab's id", () => {
    expect(savedTab(declared, "Second")).toBe("two");
  });

  it("prefers an id over a label", () => {
    const tabs = [
      { id: "a", label: "b" },
      { id: "b", label: "a" },
    ];
    expect(savedTab(tabs, "b")).toBe("b");
  });

  it("is null for nothing saved or a choice no tab names", () => {
    expect(savedTab(declared, null)).toBeNull();
    expect(savedTab(declared, "gone")).toBeNull();
  });
});

describe("pickTab", () => {
  it("shows the saved tab by id or legacy label, else the first", () => {
    expect(pickTab(declared, "two")).toBe("two");
    expect(pickTab(declared, "Second")).toBe("two");
    expect(pickTab(declared, "gone")).toBe("one");
    expect(pickTab(declared, null)).toBe("one");
    expect(pickTab([], "two")).toBeNull();
  });
});

describe("sameTabs", () => {
  it("is true for equal ids, labels and spans", () => {
    expect(
      sameTabs(
        declared,
        declared.map((tab) => ({ ...tab })),
      ),
    ).toBe(true);
  });

  it("is false for a different id, label, span, length or order", () => {
    const [first] = declared as [WindowTab, WindowTab];
    expect(sameTabs(declared, [{ id: "one", label: "First" }])).toBe(false);
    expect(sameTabs(declared, [first, { id: "x", label: "Second" }])).toBe(false);
    expect(sameTabs(declared, [first, { id: "two", label: "Other" }])).toBe(false);
    expect(sameTabs(declared, [...declared].reverse())).toBe(false);
    const span = { text: "A", fg: 1, bg: null, bold: false, italic: false, underline: false };
    expect(
      sameTabs(
        [{ id: "a", label: "A", spans: [span] }],
        [{ id: "a", label: "A", spans: [{ ...span, fg: 2 }] }],
      ),
    ).toBe(false);
  });
});

describe("pickActive", () => {
  it("keeps the saved tab when it is declared", () => {
    expect(pickActive(["a", "b", "c"], "b")).toBe("b");
  });

  it("falls back to the first tab when the saved one is not declared or absent", () => {
    expect(pickActive(["a", "b"], "gone")).toBe("a");
    expect(pickActive(["a", "b"], null)).toBe("a");
  });

  it("is null when no tab is declared", () => {
    expect(pickActive([], "a")).toBeNull();
    expect(pickActive([], null)).toBeNull();
  });
});

describe("neighbourTab", () => {
  const old = ["a", "b", "c", "d"];

  it("takes the next tab", () => {
    expect(neighbourTab(old, ["a", "c", "d"], "b")).toBe("c");
  });

  it("takes the new last tab when none after survives", () => {
    expect(neighbourTab(old, ["a", "b", "c"], "d")).toBe("c");
    expect(neighbourTab(old, ["a"], "b")).toBe("a");
  });

  it("skips removed tabs after the shown one", () => {
    expect(neighbourTab(old, ["a", "d"], "b")).toBe("d");
  });

  it("is null when the shown tab survives, was unknown, is absent or the list is empty", () => {
    expect(neighbourTab(old, ["a", "b"], "b")).toBeNull();
    expect(neighbourTab(old, ["a"], "x")).toBeNull();
    expect(neighbourTab(old, ["a"], null)).toBeNull();
    expect(neighbourTab(old, [], "b")).toBeNull();
  });
});

describe("visibleTabs", () => {
  const tabs: WindowTab[] = ["a", "b", "c", "d"].map((id) => ({ id, label: id.toUpperCase() }));
  const ids = (list: WindowTab[]): string[] => list.map((tab) => tab.id);

  it("shows all tabs without a limit or under it", () => {
    expect(ids(visibleTabs(tabs, "a"))).toEqual(["a", "b", "c", "d"]);
    expect(ids(visibleTabs(tabs, "a", 4))).toEqual(["a", "b", "c", "d"]);
    expect(ids(visibleTabs(tabs, null, 10))).toEqual(["a", "b", "c", "d"]);
  });

  it("shows the first tabs up to the limit", () => {
    expect(ids(visibleTabs(tabs, "b", 2))).toEqual(["a", "b"]);
    expect(ids(visibleTabs(tabs, null, 2))).toEqual(["a", "b"]);
  });

  it("adds the active tab when it is past the limit", () => {
    expect(ids(visibleTabs(tabs, "d", 2))).toEqual(["a", "b", "d"]);
  });

  it("ignores an active id that is not a tab", () => {
    expect(ids(visibleTabs(tabs, "zz", 2))).toEqual(["a", "b"]);
  });

  it("returns a copy", () => {
    expect(visibleTabs(tabs, "a")).not.toBe(tabs);
  });
});
