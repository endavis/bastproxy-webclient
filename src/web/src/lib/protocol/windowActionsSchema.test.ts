/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseView } from "../view/model";
import {
  MAX_WINDOW_LINES,
  MAX_WINDOW_TABS,
  WINDOW_ACTIONS,
  WINDOW_ACTIONS_FLAG,
  WINDOW_ACTIONS_PLAIN,
  WINDOW_POSITIONS,
} from "./windowActions";

type Json = Record<string, unknown>;

const dir = join(process.cwd(), "src", "lib", "protocol");
const read = (...parts: string[]): string => readFileSync(join(dir, ...parts), "utf8");
const socket = JSON.parse(read("socket-v1.schema.json")) as Json;
const view = JSON.parse(read("view-v1.schema.json")) as Json;
const socketDefs = socket["$defs"] as Record<string, Json>;
const viewDefs = view["$defs"] as Record<string, Json>;

function variants(): Json[] {
  return (socketDefs["window_action"] as { oneOf: Json[] }).oneOf;
}

function actionOf(variant: Json): Json {
  return (variant["properties"] as Record<string, Json>)["action"] as Json;
}

function valueOf(variant: Json): Json {
  return (variant["properties"] as Record<string, Json>)["value"] as Json;
}

describe("window actions against the vendored schemas", () => {
  it("lists the plain and flag actions the socket schema lists", () => {
    const [plain, flag] = variants();
    expect(actionOf(plain as Json)["enum"]).toEqual([...WINDOW_ACTIONS_PLAIN]);
    expect(actionOf(flag as Json)["enum"]).toEqual([...WINDOW_ACTIONS_FLAG]);
  });

  it("has the count actions and their maximums", () => {
    const found = variants().filter((variant) => "const" in actionOf(variant));
    const byName = Object.fromEntries(
      found.map((variant) => [actionOf(variant)["const"] as string, valueOf(variant)]),
    );
    expect((byName["max_lines"] as Json)["maximum"]).toBe(MAX_WINDOW_LINES);
    expect((byName["max_tabs"] as Json)["maximum"]).toBe(MAX_WINDOW_TABS);
    expect(Object.keys(byName).sort()).toEqual(["max_lines", "max_tabs", "position"]);
  });

  it("lists the positions in the schema's order", () => {
    expect(socketDefs["windowPosition"]?.["enum"]).toEqual([...WINDOW_POSITIONS]);
  });

  it("lists every action the view schema's menu item allows", () => {
    for (const name of ["menuitem", "submenuitem"]) {
      const props = viewDefs[name]?.["properties"] as Record<string, Json>;
      expect((props["window_action"] as Json)["enum"]).toEqual([...WINDOW_ACTIONS]);
    }
  });
});

describe("the vendored window-menu view", () => {
  const bytes = readFileSync(join(dir, "views", "window-menu.json"));
  const origin = JSON.parse(read("views", "window-menu.source.json")) as Json;

  it("matches the sha256 recorded in its source file", () => {
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(origin["sha256"]);
  });

  it("parses to four window-action leaves and a Place submenu of two", () => {
    const parsed = parseView(JSON.parse(bytes.toString("utf8")));
    const menu = parsed?.menu ?? [];
    expect(menu.filter((item) => item.windowAction !== undefined)).toHaveLength(4);
    const place = menu.find((item) => item.label === "Place");
    expect(place?.items).toHaveLength(2);
    expect(place?.items?.every((item) => item.windowAction?.action === "position")).toBe(true);
  });
});
