import { describe, expect, it, vi } from "vitest";

import { RequestError } from "../protocol/connection";
import {
  decodeLayout,
  deleteLayout,
  encodeLayout,
  layoutErrorText,
  listLayouts,
  loadLayout,
  probeLayoutAccess,
  renameLayout,
  saveLayout,
  setDefaultLayout,
  type Requester,
} from "./layouts";

const record = { open: true, x: 1, y: 2, width: 300, height: 200 };

function answering(data: unknown): { connection: Requester; request: ReturnType<typeof vi.fn> } {
  const request = vi.fn().mockResolvedValue(data);
  return { connection: { request } as Requester, request };
}

function failing(code: string): Requester {
  return { request: vi.fn().mockRejectedValue(new RequestError(code, "m")) } as Requester;
}

describe("encodeLayout and decodeLayout", () => {
  it("round-trip the windows", () => {
    const windows = { "a.b": { ...record, layer: 2 }, c: { ...record, open: false } };
    expect(encodeLayout(windows)).toEqual({ version: 1, windows });
    expect(decodeLayout(encodeLayout(windows))).toEqual(windows);
  });

  it("keeps valid colours and transparency and drops bad ones", () => {
    const decoded = decodeLayout({
      version: 1,
      windows: {
        good: { ...record, colors: { text: "#FFFFFF" }, transparency: 75 },
        bad: { ...record, colors: { text: "white", other: "#000000" }, transparency: 33 },
      },
    });
    expect(decoded).toEqual({
      good: { ...record, colors: { text: "#ffffff" }, transparency: 75 },
      bad: record,
    });
  });

  it("keeps a valid map zoom and drops a bad one, keeping the window", () => {
    const decoded = decodeLayout({
      version: 1,
      windows: { good: { ...record, mapZoom: 4 }, bad: { ...record, mapZoom: 99 } },
    });
    expect(decoded).toEqual({ good: { ...record, mapZoom: 4 }, bad: record });
  });

  it("accepts a layout with no windows", () => {
    expect(decodeLayout({ version: 1, windows: {} })).toEqual({});
  });

  it("leaves out a window record that cannot be used and keeps the rest", () => {
    expect(decodeLayout({ version: 1, windows: { good: record, bad: { open: "yes" } } })).toEqual({
      good: record,
    });
  });

  it.each([
    null,
    5,
    [],
    {},
    { version: 2, windows: {} },
    { version: 1 },
    { version: 1, windows: [] },
    { windows: [{ id: "output" }] },
  ])("rejects %j", (value) => {
    expect(decodeLayout(value)).toBeNull();
  });
});

describe("the requests", () => {
  it("list asks web.layouts.list with no data and parses the answer", async () => {
    const { connection, request } = answering({
      layouts: [{ name: "A", updated: 5.5, default: true }, { name: "B", updated: 6 }, { nope: 1 }],
      default: "A",
    });
    await expect(listLayouts(connection)).resolves.toEqual({
      layouts: [
        { name: "A", updated: 5.5, default: true },
        { name: "B", updated: 6, default: false },
      ],
      default: "A",
    });
    expect(request).toHaveBeenCalledWith("web.layouts.list");
  });

  it("list reports no default as null and rejects an answer of the wrong shape", async () => {
    await expect(
      listLayouts(answering({ layouts: [], default: null }).connection),
    ).resolves.toEqual({ layouts: [], default: null });
    await expect(listLayouts(answering("x").connection)).rejects.toMatchObject({
      code: "bad_response",
    });
    await expect(listLayouts(answering({ default: null }).connection)).rejects.toBeInstanceOf(
      RequestError,
    );
  });

  it("load sends the name and decodes the layout", async () => {
    const windows = { a: record };
    const { connection, request } = answering({
      name: "Combat",
      layout: encodeLayout(windows),
      updated: 1,
    });
    await expect(loadLayout(connection, "Combat")).resolves.toEqual({ name: "Combat", windows });
    expect(request).toHaveBeenCalledWith("web.layouts.load", { name: "Combat" });
  });

  it("load with no name asks for the default, and gets no windows when none is set", async () => {
    const { connection, request } = answering({ name: null, layout: null, updated: null });
    await expect(loadLayout(connection)).resolves.toEqual({ name: null, windows: null });
    expect(request).toHaveBeenCalledWith("web.layouts.load", undefined);
  });

  it("load gives no windows for a layout this client cannot read", async () => {
    const { connection } = answering({ name: "x", layout: { windows: [] }, updated: 1 });
    await expect(loadLayout(connection, "x")).resolves.toEqual({ name: "x", windows: null });
    await expect(loadLayout(answering(3).connection, "x")).rejects.toBeInstanceOf(RequestError);
  });

  it("save sends the encoded windows", async () => {
    const { connection, request } = answering({ name: "A", updated: 1 });
    await saveLayout(connection, "A", { a: record });
    expect(request).toHaveBeenCalledWith("web.layouts.save", {
      name: "A",
      layout: { version: 1, windows: { a: record } },
    });
  });

  it("save sends the appearance when it has any", async () => {
    const { connection, request } = answering({ name: "A", updated: 1 });
    await saveLayout(connection, "A", { a: record }, { colors: { text: "#ffaa00" } });
    expect(request).toHaveBeenCalledWith("web.layouts.save", {
      name: "A",
      layout: { version: 1, windows: { a: record }, appearance: { colors: { text: "#ffaa00" } } },
    });
  });

  it("encode adds the appearance only when it is not empty", () => {
    expect(encodeLayout({ a: record }, {})).toEqual({ version: 1, windows: { a: record } });
    expect(encodeLayout({ a: record }, { fontSize: 120 })).toEqual({
      version: 1,
      windows: { a: record },
      appearance: { fontSize: 120 },
    });
  });

  it("load returns the appearance, checked field by field", async () => {
    const { connection } = answering({
      name: "A",
      layout: {
        version: 1,
        windows: { a: record },
        appearance: { fontSize: 120, colors: { text: "#FFAA00" }, transparency: 60 },
      },
      updated: 1,
    });
    await expect(loadLayout(connection, "A")).resolves.toEqual({
      name: "A",
      windows: { a: record },
      appearance: { fontSize: 120, colors: { text: "#ffaa00" } },
    });
  });

  it("load leaves the appearance out when it is absent, invalid or empty", async () => {
    for (const appearance of [undefined, "x", 5, {}, { fontSize: 5 }]) {
      const { connection } = answering({
        name: "A",
        layout: { version: 1, windows: { a: record }, appearance },
        updated: 1,
      });
      const loaded = await loadLayout(connection, "A");
      expect(loaded).toEqual({ name: "A", windows: { a: record } });
      expect("appearance" in loaded).toBe(false);
    }
  });

  it("load has no appearance when there are no windows", async () => {
    const none = answering({ name: null, layout: null, updated: null });
    expect(await loadLayout(none.connection)).toEqual({ name: null, windows: null });
    const unreadable = answering({
      name: "x",
      layout: { windows: [], appearance: { fontSize: 120 } },
      updated: 1,
    });
    expect(await loadLayout(unreadable.connection, "x")).toEqual({ name: "x", windows: null });
  });

  it("rename, delete and default send their fields", async () => {
    const { connection, request } = answering({});
    await renameLayout(connection, "A", "B");
    await deleteLayout(connection, "B");
    await setDefaultLayout(connection, "C");
    await setDefaultLayout(connection, null);
    expect(request.mock.calls).toEqual([
      ["web.layouts.rename", { name: "A", new_name: "B" }],
      ["web.layouts.delete", { name: "B" }],
      ["web.layouts.default", { name: "C" }],
      ["web.layouts.default", { name: null }],
    ]);
  });

  it("a refused request rejects with the proxy's code", async () => {
    await expect(deleteLayout(failing("unknown_layout"), "x")).rejects.toMatchObject({
      code: "unknown_layout",
    });
  });
});

describe("probeLayoutAccess", () => {
  it("sends a list, which writes nothing, and never a save", async () => {
    const { connection, request } = answering({ layouts: [], default: null });
    await probeLayoutAccess(connection, false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith("web.layouts.list");
  });

  it.each([
    [false, "full"],
    [true, "view-only"],
  ])("takes view-only %s from the hello: %s", async (viewOnly, access) => {
    const { connection } = answering({ layouts: [], default: null });
    await expect(probeLayoutAccess(connection, viewOnly)).resolves.toBe(access);
  });

  it.each([
    ["unknown_request", "unavailable"],
    ["timeout", "unavailable"],
    ["disconnected", "unavailable"],
    ["error", "full"],
    ["bad_request", "full"],
  ])("maps the failure %s to %s", async (code, access) => {
    await expect(probeLayoutAccess(failing(code), false)).resolves.toBe(access);
  });

  it("counts a failed list as present for a view-only session too", async () => {
    await expect(probeLayoutAccess(failing("error"), true)).resolves.toBe("view-only");
  });

  it("treats an odd answer as present and a non-request failure as unavailable", async () => {
    await expect(probeLayoutAccess(answering({}).connection, false)).resolves.toBe("full");
    const odd = { request: vi.fn().mockRejectedValue(new Error("x")) } as Requester;
    await expect(probeLayoutAccess(odd, false)).resolves.toBe("unavailable");
  });
});

describe("layoutErrorText", () => {
  it.each([
    "layout_too_large",
    "not_json",
    "bad_layout",
    "bad_name",
    "bad_request",
    "unknown_layout",
    "name_taken",
    "too_many_layouts",
    "save_failed",
    "view_only",
    "unknown_request",
    "timeout",
    "disconnected",
    "error",
  ])("has its own text for %s", (code) => {
    const text = layoutErrorText(new RequestError(code, "raw"));
    expect(text).not.toContain("refused the request");
    expect(text).not.toBe("raw");
  });

  it("names an unknown code and copes with a non-request error", () => {
    expect(layoutErrorText(new RequestError("odd", "m"))).toContain("odd");
    expect(layoutErrorText(new Error("x"))).toBe("The layout request failed.");
  });
});
