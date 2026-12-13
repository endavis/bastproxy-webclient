import { describe, expect, it } from "vitest";

import { ShownTab, type TabReporter } from "./tabReport";

function recorder(): { calls: string[]; reporter: TabReporter } {
  const calls: string[] = [];
  return {
    calls,
    reporter: {
      report: (tab) => {
        calls.push(`report ${tab}`);
      },
      forget: (tab) => {
        calls.push(`forget ${tab}`);
      },
    },
  };
}

describe("ShownTab", () => {
  it("reports the first tab shown", () => {
    const { calls, reporter } = recorder();
    new ShownTab(reporter).show("a");
    expect(calls).toEqual(["report a"]);
  });

  it("forgets the tab it leaves before reporting the next", () => {
    const { calls, reporter } = recorder();
    const shown = new ShownTab(reporter);
    shown.show("a");
    shown.show("b");
    shown.show("a");
    expect(calls).toEqual(["report a", "forget a", "report b", "forget b", "report a"]);
  });

  it("asks again for the same tab, which the connection answers once", () => {
    const { calls, reporter } = recorder();
    const shown = new ShownTab(reporter);
    shown.show("a");
    shown.show("a");
    expect(calls).toEqual(["report a", "report a"]);
  });

  it("forgets the tab and reports nothing when the strip shows none", () => {
    const { calls, reporter } = recorder();
    const shown = new ShownTab(reporter);
    shown.show("a");
    shown.show(null);
    shown.show(undefined);
    expect(calls).toEqual(["report a", "forget a"]);
  });

  it("clears its tab once", () => {
    const { calls, reporter } = recorder();
    const shown = new ShownTab(reporter);
    shown.show("a");
    shown.clear();
    shown.clear();
    expect(calls).toEqual(["report a", "forget a"]);
  });

  it("reports the tab again after a clear", () => {
    const { calls, reporter } = recorder();
    const shown = new ShownTab(reporter);
    shown.show("a");
    shown.clear();
    shown.show("a");
    expect(calls).toEqual(["report a", "forget a", "report a"]);
  });

  it("does nothing without a reporter", () => {
    const shown = new ShownTab(undefined);
    expect(() => {
      shown.show("a");
      shown.show("b");
      shown.show(null);
      shown.clear();
    }).not.toThrow();
  });
});
