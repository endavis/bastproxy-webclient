import { describe, expect, it } from "vitest";

import { parsePopoutTarget, popoutQuery, popoutUrl, targetKey } from "./target";

describe("parsePopoutTarget", () => {
  it("reads a topic and a plugin", () => {
    expect(parsePopoutTarget("?window=bp.status")).toEqual({ kind: "topic", id: "bp.status" });
    expect(parsePopoutTarget("?plugin=plugins.core.web")).toEqual({
      kind: "plugin",
      id: "plugins.core.web",
    });
  });

  it("is null for no target, both, an empty or an unusable value", () => {
    expect(parsePopoutTarget("")).toBeNull();
    expect(parsePopoutTarget("?x=1")).toBeNull();
    expect(parsePopoutTarget("?window=a&plugin=b")).toBeNull();
    expect(parsePopoutTarget("?window=")).toBeNull();
    expect(parsePopoutTarget(`?window=${"a".repeat(257)}`)).toBeNull();
    expect(parsePopoutTarget("?window=%00")).toBeNull();
    expect(parsePopoutTarget("?window=na%C3%AFve")).toBeNull();
  });

  it("takes the longest allowed value", () => {
    expect(parsePopoutTarget(`?window=${"a".repeat(256)}`)?.id).toHaveLength(256);
  });
});

describe("popout URLs", () => {
  it("round-trips a target through its query, escaping what needs it", () => {
    for (const id of ["bp.status", "a b&c=d", "50%"]) {
      const target = { kind: "topic", id } as const;
      expect(parsePopoutTarget(`?${popoutQuery(target)}`)).toEqual(target);
    }
  });

  it("keeps the page's path", () => {
    expect(popoutUrl({ pathname: "/webclient/" }, { kind: "topic", id: "t" })).toBe(
      "/webclient/?window=t",
    );
    expect(popoutUrl({ pathname: "/webclient/index.html" }, { kind: "plugin", id: "p.q" })).toBe(
      "/webclient/index.html?plugin=p.q",
    );
  });

  it("names a target by kind and id", () => {
    expect(targetKey({ kind: "topic", id: "x" })).not.toBe(targetKey({ kind: "plugin", id: "x" }));
  });
});
