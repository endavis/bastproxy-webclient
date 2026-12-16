/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COUNTDOWN_FORMATS } from "../windows/countdown";
import {
  ALIGNS,
  BADGE_SPAN_KEYS,
  MAX_COPY_TEXT,
  MAX_MENU_ITEMS,
  MAX_PROMPT_CHOICES,
  MAX_PROMPT_MULTI_CHOICES,
  MAX_PROMPT_FIELDS,
  MAX_PROMPT_NAME,
  MAX_PROMPT_TEXT,
  MAX_TOOLTIP_TEXT,
  MENU_ITEM_KEYS,
  SUBMENU_ITEM_KEYS,
  NODE_TYPES,
  PROMPT_CHOICE_KEYS,
  PROMPT_COLOUR_PATTERN,
  PROMPT_FIELD_KEYS,
  PROMPT_FIELD_KINDS,
  SPAN_KEYS,
  VIEW_VERSION,
} from "../view/model";
import { HINT_KEYS } from "./hints";
import {
  CALL_REASONS,
  CLIENT_MESSAGE_TYPES,
  CLOSE_CODES,
  ERROR_CODES,
  MAX_PACKAGE_NAME,
  MAX_PACKAGE_URL,
  MAX_PACKAGE_VERSION,
  MESSAGE_FIELDS,
  PACKAGE_KEYS,
  PROTOCOL_VERSION,
  SERVER_MESSAGE_TYPES,
  LINK_KEYS,
  OUTPUT_SPAN_KEYS,
  type MessageType,
} from "./types";

type Json = Record<string, unknown>;

// vitest runs from src/web, and jsdom gives import.meta.url a non-file scheme.
const dir = join(process.cwd(), "src", "lib", "protocol");
const schemaBytes = readFileSync(join(dir, "socket-v1.schema.json"));
const schema = JSON.parse(schemaBytes.toString("utf8")) as Json;
const source = JSON.parse(readFileSync(join(dir, "socket-v1.schema.source.json"), "utf8")) as Json;
const defs = schema["$defs"] as Record<string, Json>;

function def(name: string): Json {
  const found = defs[name];
  if (found === undefined) throw new Error(`no $defs/${name} in the schema`);
  return found;
}

function refNames(name: string): string[] {
  const variants = def(name)["oneOf"] as { $ref: string }[];
  return variants.map((variant) => variant.$ref.replace("#/$defs/", ""));
}

function sorted<T>(values: readonly T[]): T[] {
  return [...values].sort();
}

function fields(variant: Json): { required: string[]; all: string[] } {
  return {
    required: variant["required"] as string[],
    all: Object.keys(variant["properties"] as Json),
  };
}

function schemaFields(type: MessageType): { required: string[]; optional: string[] } {
  const definition = def(type);
  const variants = (definition["oneOf"] as Json[] | undefined) ?? [definition];
  const first = fields(variants[0] ?? {});
  const all = new Set(variants.flatMap((variant) => fields(variant).all));
  return {
    required: first.required,
    optional: [...all].filter((f) => !first.required.includes(f)),
  };
}

describe("the vendored schema", () => {
  it("matches the sha256 recorded in the source file", () => {
    expect(createHash("sha256").update(schemaBytes).digest("hex")).toBe(source["sha256"]);
  });

  it("is byte-for-byte core's file when BASTPROXY_CORE_DIR points at a core checkout", (ctx) => {
    const core = process.env["BASTPROXY_CORE_DIR"];
    if (core === undefined || core === "") ctx.skip();
    const theirs = readFileSync(join(core ?? "", ...(source["path"] as string).split("/")));
    expect(theirs.equals(schemaBytes)).toBe(true);
  });

  it("is the protocol version the client speaks", () => {
    expect((def("version") as Json)["const"]).toBe(PROTOCOL_VERSION);
    expect((def("hello")["properties"] as Record<string, Json>)["protocol"]?.["const"]).toBe(
      PROTOCOL_VERSION,
    );
  });

  it("lists the server and client message types", () => {
    expect(sorted(refNames("serverMessage"))).toEqual(sorted(SERVER_MESSAGE_TYPES));
    expect(sorted(refNames("clientMessage"))).toEqual(sorted(CLIENT_MESSAGE_TYPES));
  });

  it("lists the error codes, call reasons and close codes", () => {
    expect(sorted(def("errorCode")["enum"] as string[])).toEqual(sorted(ERROR_CODES));
    expect(sorted(def("callReason")["enum"] as string[])).toEqual(sorted(CALL_REASONS));
    const closeCodes = (def("closeCode")["oneOf"] as { const: number }[]).map((c) => c.const);
    expect(sorted(closeCodes)).toEqual(sorted(CLOSE_CODES));
  });

  it.each([...SERVER_MESSAGE_TYPES, ...CLIENT_MESSAGE_TYPES])(
    "has the fields of %s",
    (type: MessageType) => {
      const expected = schemaFields(type);
      expect(sorted(MESSAGE_FIELDS[type].required)).toEqual(sorted(expected.required));
      expect(sorted(MESSAGE_FIELDS[type].optional)).toEqual(sorted(expected.optional));
    },
  );
});

describe("packages", () => {
  it("are an optional hello array of packages", () => {
    expect(MESSAGE_FIELDS.hello.optional).toContain("packages");
    const props = def("hello")["properties"] as Record<string, Json>;
    expect(props["packages"]?.["type"]).toBe("array");
    expect(props["packages"]?.["items"]).toEqual({ $ref: "#/$defs/package" });
    expect(def("hello")["required"]).not.toContain("packages");
  });

  it("have the keys the client reads", () => {
    const props = def("package")["properties"] as Json;
    expect(sorted(Object.keys(props))).toEqual(sorted(PACKAGE_KEYS));
    expect(def("package")["required"]).toEqual(["name", "version"]);
    expect(def("package")["additionalProperties"]).toBe(false);
  });

  it("have the lengths the client enforces", () => {
    const props = def("package")["properties"] as Record<string, Json>;
    expect(props["name"]?.["maxLength"]).toBe(MAX_PACKAGE_NAME);
    expect(props["version"]?.["maxLength"]).toBe(MAX_PACKAGE_VERSION);
    expect(props["url"]?.["maxLength"]).toBe(MAX_PACKAGE_URL);
  });
});

describe("the topics message", () => {
  it("has optional topic_hints and packages", () => {
    expect(MESSAGE_FIELDS.topics.required).toContain("topics");
    expect(sorted(MESSAGE_FIELDS.topics.optional)).toEqual(["packages", "topic_hints"]);
    const props = def("topics")["properties"] as Record<string, Json>;
    expect(props["topic_hints"]).toEqual({ $ref: "#/$defs/topicHints" });
    expect(props["packages"]?.["items"]).toEqual({ $ref: "#/$defs/package" });
    expect(def("topics")["required"]).not.toContain("packages");
    expect(def("topics")["required"]).not.toContain("topic_hints");
  });
});

describe("provider display hints", () => {
  it("are an optional hello field", () => {
    expect(MESSAGE_FIELDS.hello.optional).toContain("topic_hints");
    const props = def("hello")["properties"] as Record<string, Json>;
    expect(props["topic_hints"]).toEqual({ $ref: "#/$defs/topicHints" });
    expect(def("hello")["required"]).not.toContain("topic_hints");
  });

  it("have the keys the client reads", () => {
    const props = def("providerHints")["properties"] as Json;
    expect(sorted(Object.keys(props))).toEqual(sorted(HINT_KEYS));
  });

  it("list fields as a name and a label", () => {
    const props = def("providerHints")["properties"] as Record<string, Json>;
    const items = (props["fields"] as Json)["items"] as Json;
    expect(sorted(items["required"] as string[])).toEqual(["label", "name"]);
    expect(items["additionalProperties"]).toBe(false);
  });
});

const VIEW_FILES = [
  "view-v1.schema",
  "views/text",
  "views/table",
  "views/tabs",
  "views/tabs-selected",
  "views/header-footer",
  "views/full",
  "views/countdown",
  "views/menu",
  "views/badge",
  "views/details",
  "views/copy",
  "views/tooltip",
  "views/submenu",
  "views/prompt",
];

function viewFile(name: string): string {
  return join(dir, ...`${name}.json`.split("/"));
}

describe.each(VIEW_FILES)("the vendored view file %s", (name) => {
  const bytes = readFileSync(viewFile(name));
  const origin = JSON.parse(readFileSync(viewFile(`${name}.source`), "utf8")) as Json;

  it("matches the sha256 recorded in its source file", () => {
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(origin["sha256"]);
  });

  it("records a full commit and core's repository", () => {
    expect(origin["commit"]).toMatch(/^[0-9a-f]{40}$/);
    expect(origin["repository"]).toBe("https://github.com/endavis/bastproxy");
  });

  it("is byte-for-byte core's file when BASTPROXY_CORE_DIR points at a core checkout", (ctx) => {
    const core = process.env["BASTPROXY_CORE_DIR"];
    if (core === undefined || core === "") ctx.skip();
    const theirs = readFileSync(join(core ?? "", ...(origin["path"] as string).split("/")));
    expect(theirs.equals(bytes)).toBe(true);
  });
});

describe("the view renderer", () => {
  const viewSchema = JSON.parse(readFileSync(viewFile("view-v1.schema"), "utf8")) as Json;
  const viewDefs = viewSchema["$defs"] as Record<string, Json>;

  function viewDef(name: string): Json {
    const found = viewDefs[name];
    if (found === undefined) throw new Error(`no $defs/${name} in the view schema`);
    return found;
  }

  it("renders the view version the schema declares", () => {
    expect((viewSchema["properties"] as Record<string, Json>)["v"]?.["const"]).toBe(VIEW_VERSION);
  });

  it("declares header_rows as an integer of 1 or more that needs a header", () => {
    const rows = (viewSchema["properties"] as Record<string, Json>)["header_rows"];
    expect(rows?.["type"]).toBe("integer");
    expect(rows?.["minimum"]).toBe(1);
    expect(viewSchema["dependentRequired"]).toEqual({ header_rows: ["header"] });
  });

  it("declares follow_end as a boolean", () => {
    const flag = (viewSchema["properties"] as Record<string, Json>)["follow_end"];
    expect(flag?.["type"]).toBe("boolean");
  });

  it("knows the node types the schema lists", () => {
    const refs = (viewDef("node")["oneOf"] as { $ref: string }[]).map((item) =>
      item.$ref.replace("#/$defs/", ""),
    );
    expect(sorted(refs)).toEqual(sorted(NODE_TYPES));
  });

  it("knows the alignments the schema lists", () => {
    expect(sorted(viewDef("align")["enum"] as string[])).toEqual(sorted(ALIGNS));
  });

  it("knows the span keys the schema lists", () => {
    expect(sorted(Object.keys(viewDef("vspan")["properties"] as Json))).toEqual(sorted(SPAN_KEYS));
  });

  it("knows the countdown formats the schema lists", () => {
    const props = viewDef("vspan")["properties"] as Record<string, Json>;
    expect(sorted(props["format"]?.["enum"] as string[])).toEqual(sorted(COUNTDOWN_FORMATS));
  });

  it("knows the menu item keys the schema lists", () => {
    expect(sorted(Object.keys(viewDef("menuitem")["properties"] as Json))).toEqual(
      sorted(MENU_ITEM_KEYS),
    );
  });

  it("knows the submenu item keys the schema lists", () => {
    expect(sorted(Object.keys(viewDef("submenuitem")["properties"] as Json))).toEqual(
      sorted(SUBMENU_ITEM_KEYS),
    );
  });

  it("knows the badge span keys the schema lists", () => {
    expect(sorted(Object.keys(viewDef("badgespan")["properties"] as Json))).toEqual(
      sorted(BADGE_SPAN_KEYS),
    );
  });

  it("types the badge as a list of badge spans", () => {
    const props = viewSchema["properties"] as Record<string, Json>;
    expect((props["badge"]?.["items"] as Json)["$ref"]).toBe("#/$defs/badgespan");
  });

  it("requires only a label on a menu item, and args only with a command", () => {
    expect(viewDef("menuitem")["required"]).toEqual(["label"]);
    expect(viewDef("menuitem")["dependentRequired"]).toEqual({
      args: ["command"],
      hint: ["command"],
      prompt: ["command"],
    });
  });

  it("allows a prompt on a submenu item only with a command", () => {
    expect(viewDef("submenuitem")["dependentRequired"]).toEqual({
      args: ["command"],
      hint: ["command"],
      prompt: ["command"],
    });
  });

  it("types a prompt as a list of fields on a link, a menu item and a submenu item", () => {
    const linkProps = viewDef("link")["properties"] as Record<string, Json>;
    expect(linkProps["prompt"]?.["$ref"]).toBe("#/$defs/prompt");
    const menuProps = viewDef("menuitem")["properties"] as Record<string, Json>;
    expect(menuProps["prompt"]?.["$ref"]).toBe("#/$defs/link/properties/prompt");
    const subProps = viewDef("submenuitem")["properties"] as Record<string, Json>;
    expect(subProps["prompt"]?.["$ref"]).toBe("#/$defs/menuitem/properties/prompt");
    const prompt = viewDef("prompt");
    expect(prompt["type"]).toBe("array");
    expect(prompt["minItems"]).toBe(1);
    expect((prompt["items"] as Json)["$ref"]).toBe("#/$defs/promptfield");
  });

  it("allows as many prompt fields as the client keeps", () => {
    expect(viewDef("prompt")["maxItems"]).toBe(MAX_PROMPT_FIELDS);
  });

  it("knows the prompt field keys the schema lists, with name and label required", () => {
    expect(sorted(Object.keys(viewDef("promptfield")["properties"] as Json))).toEqual(
      sorted(PROMPT_FIELD_KEYS),
    );
    expect(viewDef("promptfield")["required"]).toEqual(["name", "label"]);
  });

  it("knows the prompt field kinds the schema lists", () => {
    const props = viewDef("promptfield")["properties"] as Record<string, Json>;
    expect(props["kind"]?.["enum"]).toEqual([...PROMPT_FIELD_KINDS]);
  });

  it("accepts the colour codes the schema's colour default pattern does", () => {
    const branch = (viewDef("promptfield")["allOf"] as Json[]).find(
      (entry) => JSON.stringify(entry).includes('"kind"') && entry["then"] !== undefined,
    );
    const then = branch?.["then"] as Json;
    const props = then["properties"] as Record<string, Json>;
    expect(props["default"]?.["pattern"]).toBe(`^(?:${PROMPT_COLOUR_PATTERN})$`);
  });

  it("allows as much prompt text as the client keeps, on one line", () => {
    const props = viewDef("promptfield")["properties"] as Record<string, Json>;
    expect(props["name"]?.["maxLength"]).toBe(MAX_PROMPT_NAME);
    for (const key of ["label", "placeholder", "default"]) {
      expect(props[key]?.["maxLength"]).toBe(MAX_PROMPT_TEXT);
    }
    for (const key of ["name", "label", "placeholder", "default"]) {
      expect(props[key]?.["minLength"]).toBe(1);
    }
    for (const key of ["name", "label", "placeholder"]) {
      expect(props[key]?.["not"]).toEqual({ pattern: "[\\r\\n]" });
    }
    // A list default (multiple fields) is checked per item; a text default stays one line.
    expect(props["default"]?.["not"]).toEqual({ type: "string", pattern: "[\\r\\n]" });
    expect(props["required"]?.["type"]).toBe("boolean");
  });

  it("allows as many choices as the client keeps, each a single line of text", () => {
    const props = viewDef("promptfield")["properties"] as Record<string, Json>;
    expect(props["choices"]?.["$ref"]).toBe("#/$defs/promptchoicesmulti");
    // A field that is not multiple keeps the single-dropdown limit.
    const branch = (viewDef("promptfield")["allOf"] as Json[])[0] as Record<string, Json>;
    const single = branch["else"]?.["properties"] as Record<string, Json>;
    expect(single["choices"]?.["$ref"]).toBe("#/$defs/promptchoices");
    expect(viewDef("promptchoicesmulti")["maxItems"]).toBe(MAX_PROMPT_MULTI_CHOICES);
    expect(props["default_selected_tab"]?.["type"]).toBe("boolean");
    expect(viewDef("promptfield")["dependentRequired"]).toEqual({
      default_selected_tab: ["choices"],
    });
    const choices = viewDef("promptchoices");
    expect(choices["minItems"]).toBe(1);
    expect(choices["maxItems"]).toBe(MAX_PROMPT_CHOICES);
    expect((choices["items"] as Json)["$ref"]).toBe("#/$defs/promptchoice");
    const choice = viewDef("promptchoice");
    expect(sorted(Object.keys(choice["properties"] as Json))).toEqual(sorted(PROMPT_CHOICE_KEYS));
    expect(choice["required"]).toEqual(["value", "label"]);
    expect(choice["additionalProperties"]).toBe(false);
    for (const key of ["value", "label"]) {
      const text = (choice["properties"] as Record<string, Json>)[key];
      expect(text?.["minLength"]).toBe(1);
      expect(text?.["maxLength"]).toBe(MAX_PROMPT_TEXT);
      expect(text?.["not"]).toEqual({ pattern: "[\\r\\n]" });
    }
    const fill = (choice["properties"] as Record<string, Json>)["fill"];
    expect(fill?.["minLength"]).toBe(0);
    expect(fill?.["maxLength"]).toBe(MAX_PROMPT_TEXT);
    expect(fill?.["not"]).toEqual({ type: "string", pattern: "[\\r\\n]" });
    // options lists multiple-field choice values, so it follows the multi list limits.
    const options = (choice["properties"] as Record<string, Json>)["options"];
    expect(options?.["type"]).toBe("array");
    expect(options?.["maxItems"]).toBe(MAX_PROMPT_MULTI_CHOICES);
    expect(options?.["uniqueItems"]).toBe(true);
    const entry = options?.["items"] as Record<string, Json>;
    expect(entry["minLength"]).toBe(1);
    expect(entry["maxLength"]).toBe(MAX_PROMPT_TEXT);
    expect(entry["not"]).toEqual({ pattern: "[\\r\\n]" });
  });

  it("allows a default_from name as long as the client keeps, on one line, and not with default or choices", () => {
    const from = (viewDef("promptfield")["properties"] as Record<string, Json>)["default_from"];
    expect(from?.["type"]).toBe("string");
    expect(from?.["minLength"]).toBe(1);
    expect(from?.["maxLength"]).toBe(MAX_PROMPT_NAME);
    expect(from?.["not"]).toEqual({ pattern: "[\\r\\n]" });
    expect(viewDef("promptfield")["dependentSchemas"]).toEqual({
      default_from: { not: { required: ["default"] } },
      multiple: { required: ["choices"] },
    });
    // Only a multiple field may take its ticks from default_from with choices.
    const branch = (viewDef("promptfield")["allOf"] as Json[])[0] as Record<string, Json>;
    expect(branch["else"]?.["not"]).toEqual({ required: ["default_from", "choices"] });
  });

  it("allows as many menu items as the client keeps", () => {
    const props = viewSchema["properties"] as Record<string, Json>;
    expect(props["menu"]?.["maxItems"]).toBe(MAX_MENU_ITEMS);
  });

  it("types a tab label as text or a list of spans, and a tabs node's selected as a string", () => {
    const label = (viewDef("tab")["properties"] as Record<string, Json>)["label"] as Json;
    const kinds = (label["oneOf"] as Json[]).map((item) => item["type"]);
    expect(kinds).toEqual(["string", "array"]);
    const items = (label["oneOf"] as Json[])[1]?.["items"] as Json;
    expect(items["$ref"]).toBe("#/$defs/vspan");
    const props = viewDef("tabs")["properties"] as Record<string, Json>;
    expect(props["selected"]?.["type"]).toBe("string");
  });

  it("allows as much copy text as the client keeps", () => {
    const props = viewDef("vspan")["properties"] as Record<string, Json>;
    expect(props["copy"]?.["maxLength"]).toBe(MAX_COPY_TEXT);
    expect(props["copy"]?.["minLength"]).toBe(1);
  });

  it("allows as much tooltip text as the client keeps", () => {
    const props = viewDef("vspan")["properties"] as Record<string, Json>;
    expect(props["tooltip"]?.["maxLength"]).toBe(MAX_TOOLTIP_TEXT);
    expect(props["tooltip"]?.["minLength"]).toBe(1);
  });
});

describe("the output span in the socket schema", () => {
  it("has the keys the client reads", () => {
    expect(sorted(Object.keys(def("outputSpan")["properties"] as Json))).toEqual(
      sorted(OUTPUT_SPAN_KEYS),
    );
  });

  it("has a link with the keys the client reads", () => {
    expect(sorted(Object.keys(def("link")["properties"] as Json))).toEqual(sorted(LINK_KEYS));
    expect(def("link")["required"]).toEqual(["command"]);
  });
});
