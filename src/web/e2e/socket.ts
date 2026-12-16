// Frame builders shared by the browser tests that mock `/ws`.

export const hello = (
  proxy = "9.9",
  topics: string[] = [],
  topicHints?: Record<string, unknown>,
  viewOnly = false,
  packages?: unknown,
): string =>
  JSON.stringify({
    v: 1,
    type: "hello",
    protocol: 1,
    proxy,
    connection: "c",
    topics,
    view_only: viewOnly,
    ...(topicHints === undefined ? {} : { topic_hints: topicHints }),
    ...(packages === undefined ? {} : { packages }),
  });

export const output = (text: string, options: { prompt?: boolean; record: string }): string =>
  JSON.stringify({
    v: 1,
    type: "output",
    spans: [{ text, fg: null, bg: null, bold: false }],
    prompt: options.prompt ?? false,
    record: options.record,
  });

/** What a click on an output link runs. */
export interface OutputLinkTarget {
  command: string;
  args?: string | string[];
  hint?: string;
  prompt?: {
    name: string;
    label: string;
    placeholder?: string;
    default?: string | string[];
    required?: boolean;
    choices?: { value: string; label: string; fill?: string | string[]; options?: string[] }[];
    default_from?: string;
    multiple?: boolean;
    kind?: "colour";
  }[];
}

const linkSpans = (
  before: string,
  label: string,
  link: OutputLinkTarget,
  after: string,
): Record<string, unknown>[] => [
  { text: before, fg: null, bg: null, bold: false },
  { text: label, fg: null, bg: null, bold: false, link },
  { text: after, fg: null, bg: null, bold: false },
];

/** An output frame whose middle span carries a link. */
export const linkedOutput = (
  before: string,
  label: string,
  link: OutputLinkTarget,
  after: string,
  record: string,
): string =>
  JSON.stringify({
    v: 1,
    type: "output",
    spans: linkSpans(before, label, link, after),
    prompt: false,
    record,
  });

/** A replay of one output line whose middle span carries a link. */
export const linkedReplay = (
  before: string,
  label: string,
  link: OutputLinkTarget,
  after: string,
  record: string,
): string =>
  JSON.stringify({
    v: 1,
    type: "replay",
    lines: [
      {
        v: 1,
        type: "output",
        spans: linkSpans(before, label, link, after),
        prompt: false,
        record,
      },
    ],
  });

/** The result frame of a call that ran: one plain line of reply text. */
export const callResult = (id: unknown, text: string): string =>
  JSON.stringify({
    v: 1,
    type: "result",
    id,
    ok: true,
    reply: { lines: [[{ text, fg: null, bg: null, bold: false }]], data: null },
  });

/** The result frame of a refused call, with a reply that says why. */
export const callRefused = (id: unknown, text: string): string =>
  JSON.stringify({
    v: 1,
    type: "result",
    id,
    ok: false,
    reason: "failed",
    reply: { lines: [[{ text, fg: null, bg: null, bold: false }]], data: null },
  });

/** One output frame with a coloured and a plain span, for tests that need styled lines. */
export const colouredOutput = (index: number): string =>
  JSON.stringify({
    v: 1,
    type: "output",
    spans: [
      { text: `line ${index} `, fg: 1 + (index % 7), bg: null, bold: index % 3 === 0 },
      {
        text: "some text that runs on for a while to look like MUD output",
        fg: null,
        bg: null,
        bold: false,
      },
    ],
    prompt: false,
    record: `r${index}`,
  });

export const replay = (count: number): string =>
  JSON.stringify({
    v: 1,
    type: "replay",
    lines: Array.from({ length: count }, (_, index) => ({
      v: 1,
      type: "output",
      spans: [
        { text: `old ${index} `, fg: 2 + (index % 5), bg: null, bold: false },
        { text: "replayed text that runs on for a while", fg: null, bg: null, bold: false },
      ],
      prompt: false,
      record: `p${index}`,
    })),
  });

/** A replay of the given output records, with the resume flag when the socket asked to resume. */
export const resumedReplay = (
  records: { text: string; record: string }[],
  resumed: boolean,
): string =>
  JSON.stringify({
    v: 1,
    type: "replay",
    resumed,
    lines: records.map(({ text, record }) => ({
      v: 1,
      type: "output",
      spans: [{ text, fg: null, bg: null, bold: false }],
      prompt: false,
      record,
    })),
  });

/** The answer to a heartbeat ping, carrying the ping's id. */
export const pong = (id: unknown): string => JSON.stringify({ v: 1, type: "pong", id });

/** What a proxy older than the heartbeat answers a ping with. */
export const pingRefused = (): string =>
  JSON.stringify({
    v: 1,
    type: "error",
    code: "unknown_type",
    message: "unknown message type",
    for: "ping",
  });

export const viewOnlyError = (): string =>
  JSON.stringify({
    v: 1,
    type: "error",
    code: "view_only",
    message: "this session is view only",
  });

export const snapshot = (topic: string, data: unknown, unavailable?: string): string =>
  JSON.stringify({
    v: 1,
    type: "snapshot",
    topic,
    data,
    ...(unavailable === undefined ? {} : { unavailable }),
  });

/** A plugin's request to change its own window (`value` only for the actions that take one). */
export const windowAction = (topic: string, action: string, value?: unknown): string =>
  JSON.stringify({
    v: 1,
    type: "window_action",
    topic,
    action,
    ...(value === undefined ? {} : { value }),
  });

export const update = (topic: string, data: unknown): string =>
  JSON.stringify({ v: 1, type: "update", topic, data });

export const topicRemoved = (topic: string): string =>
  JSON.stringify({
    v: 1,
    type: "error",
    code: "topic_removed",
    message: "topic removed",
    topic,
  });

const response = (id: unknown, name: string, data: unknown): string =>
  JSON.stringify({ v: 1, type: "response", id, name, ok: true, data });

const failedResponse = (id: unknown, name: string, code: string): string =>
  JSON.stringify({ v: 1, type: "response", id, name, ok: false, code, message: "m" });

const requestError = (id: unknown, code: string): string =>
  JSON.stringify({ v: 1, type: "error", code, message: "m", for: "request", id });

/** What a mocked proxy does with the layouts requests of one page. */
export interface LayoutProxy {
  /** The layouts stored, by name: the payload each save sent. */
  layouts: Map<string, unknown>;
  defaultName: () => string | null;
  /** Every request frame received, in order. */
  requests: Record<string, unknown>[];
}

/**
 * Route `/ws` to a proxy that says hello with the topics, answers a subscribe with a snapshot
 * and answers the layouts requests the way the proxy's layouts plugin does. `access` "view-only"
 * refuses the requests that change layouts; "missing" answers every request with
 * unknown_request, as a proxy without the plugin does.
 */
export async function layoutProxy(
  page: import("@playwright/test").Page,
  options: {
    topics?: string[];
    access?: "full" | "view-only" | "missing";
    layouts?: Record<string, unknown>;
    defaultName?: string | null;
  } = {},
): Promise<LayoutProxy> {
  const access = options.access ?? "full";
  const layouts = new Map<string, unknown>(Object.entries(options.layouts ?? {}));
  let defaultName = options.defaultName ?? null;
  const requests: Record<string, unknown>[] = [];
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), { hp: 10 }));
        return;
      }
      if (message["type"] !== "request") return;
      requests.push(message);
      const { id } = message;
      const name = String(message["name"]);
      const data = (message["data"] ?? {}) as Record<string, unknown>;
      const field = (key: string): string | null =>
        typeof data[key] === "string" ? (data[key] as string) : null;
      if (access === "missing") {
        ws.send(requestError(id, "unknown_request"));
        return;
      }
      const changes = !["web.layouts.list", "web.layouts.load"].includes(name);
      if (access === "view-only" && changes) {
        ws.send(requestError(id, "view_only"));
        return;
      }
      const target = field("name");
      switch (name) {
        case "web.layouts.list":
          ws.send(
            response(id, name, {
              layouts: [...layouts.keys()].map((key) => ({
                name: key,
                updated: 1,
                default: key === defaultName,
              })),
              default: defaultName,
            }),
          );
          return;
        case "web.layouts.load": {
          const wanted = target ?? defaultName;
          if (wanted === null) {
            ws.send(response(id, name, { name: null, layout: null, updated: null }));
          } else if (!layouts.has(wanted)) {
            ws.send(failedResponse(id, name, "unknown_layout"));
          } else {
            ws.send(response(id, name, { name: wanted, layout: layouts.get(wanted), updated: 1 }));
          }
          return;
        }
        case "web.layouts.save":
          if (target === null || data["layout"] === undefined) {
            ws.send(failedResponse(id, name, "bad_request"));
          } else if (layouts.has(target) || layouts.size < 50) {
            layouts.set(target, data["layout"]);
            ws.send(response(id, name, { name: target, updated: 1 }));
          } else {
            ws.send(failedResponse(id, name, "too_many_layouts"));
          }
          return;
        case "web.layouts.rename": {
          const to = field("new_name");
          if (target === null || to === null) ws.send(failedResponse(id, name, "bad_request"));
          else if (!layouts.has(target)) ws.send(failedResponse(id, name, "unknown_layout"));
          else if (layouts.has(to)) ws.send(failedResponse(id, name, "name_taken"));
          else {
            layouts.set(to, layouts.get(target));
            layouts.delete(target);
            if (defaultName === target) defaultName = to;
            ws.send(response(id, name, { name: to }));
          }
          return;
        }
        case "web.layouts.delete":
          if (target === null || !layouts.has(target)) {
            ws.send(failedResponse(id, name, "unknown_layout"));
          } else {
            layouts.delete(target);
            if (defaultName === target) defaultName = null;
            ws.send(response(id, name, { name: target }));
          }
          return;
        case "web.layouts.default":
          if (target !== null && !layouts.has(target)) {
            ws.send(failedResponse(id, name, "unknown_layout"));
          } else {
            defaultName = target;
            ws.send(response(id, name, { default: defaultName }));
          }
          return;
        default:
          ws.send(requestError(id, "unknown_request"));
      }
    });
    ws.send(
      hello(
        "9.9",
        options.topics ?? ["test.alpha", "test.beta"],
        undefined,
        access === "view-only",
      ),
    );
  });
  return { layouts, defaultName: () => defaultName, requests };
}

/** What a mocked proxy does with the plugin requests of one page. */
export interface PluginProxy {
  /** Every request frame received, in order. */
  requests: Record<string, unknown>[];
  /** The lines the page sent as input, in order, and any call frame it sent. */
  inputs: string[];
  calls: string[];
  /** The current values of the Web plugin's settings. */
  values: Record<string, unknown>;
  /** Unload the Web plugin: the topic updates and a get is refused. */
  unload: () => void;
  /** Load it again. */
  load: () => void;
  /** Close the socket and keep every later one from saying hello until `restore`. */
  drop: () => void;
  /** Let the page's socket say hello again. */
  restore: () => void;
}

const PLUGINS_TOPIC = "web.plugins.state";

const pluginEntry = (id: string, name: string, pkg: string): Record<string, unknown> => ({
  id,
  name,
  short_name: name.toLowerCase(),
  package: pkg,
  version: "1.0",
  purpose: `${name} plugin`,
  can_reload: true,
  can_unload: true,
});

/**
 * Route `/ws` to a proxy that lists the plugins topic, sends its snapshot and answers
 * web.plugins.get and web.plugins.set for a Web plugin the way the proxy's plugins plugin does:
 * a refused port gives an `invalid` answer with a message, and every change updates the topic.
 * Two other plugins are listed so the menu has groups. A call runs a command and answers with
 * one line.
 */
export async function pluginProxy(
  page: import("@playwright/test").Page,
  options: { viewOnly?: boolean; tabs?: boolean } = {},
): Promise<PluginProxy> {
  const requests: Record<string, unknown>[] = [];
  const inputs: string[] = [];
  const calls: string[] = [];
  const values: Record<string, unknown> = { port: 80, enabled: true };
  const defaults: Record<string, unknown> = { port: 8080, enabled: true };
  let loaded = true;
  let current: {
    send: (frame: string) => void;
    close: (options?: { code?: number }) => void;
  } | null = null;
  let dropped = false;
  let held: { send: (frame: string) => void } | null = null;
  const sayHello = (target: { send: (frame: string) => void }): void =>
    target.send(hello("9.9", [PLUGINS_TOPIC], undefined, options.viewOnly === true));

  const snapshotData = (): Record<string, unknown> => ({
    plugins: [
      ...(loaded ? [pluginEntry("plugins.core.web", "Web", "plugins.core")] : []),
      pluginEntry("plugins.core.layouts", "Layouts", "plugins.core"),
      pluginEntry("plugins.test.cookbook", "Cookbook", "plugins.test"),
    ],
    settings: { "plugins.core.web": { ...values } },
  });
  const push = (): void => current?.send(update(PLUGINS_TOPIC, snapshotData()));

  const detail = (): Record<string, unknown> => ({
    plugin: "plugins.core.web",
    help: "The web plugin serves the web client.",
    settings: [
      { name: "port", type: "int", help: "The port" },
      { name: "enabled", type: "bool", help: "Serve the web client" },
    ].map((setting) => ({
      ...setting,
      value: values[setting.name],
      default: defaults[setting.name],
      readonly: false,
      secret: false,
    })),
    ...(options.tabs === true
      ? {
          tabs: {
            type: "tabs",
            tabs: [
              {
                type: "tab",
                id: "api",
                label: "API",
                body: [
                  {
                    type: "text",
                    lines: [
                      { spans: [{ text: "Functions of the web plugin" }] },
                      {
                        spans: [
                          { text: "Show the API", link: { command: "#bp.plugins.core.web.api" } },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        }
      : {}),
    commands: [
      {
        name: "status",
        command: "#bp.plugins.core.web.status",
        group: "info",
        short_help: "Show the web status",
        description: "Show the web status",
        arguments: [],
      },
      {
        name: "kick",
        command: "#bp.plugins.core.web.kick",
        group: "info",
        short_help: "Kick a client",
        description: "Kick a client",
        arguments: [
          {
            name: "client",
            help: "Which client",
            required: true,
            flags: [],
            default: null,
            nargs: null,
            choices: null,
          },
          {
            name: "how",
            help: "How to kick",
            required: false,
            flags: ["--how"],
            default: "soft",
            nargs: null,
            choices: ["soft", "hard"],
          },
          {
            name: "help",
            help: "show this help message and exit",
            required: false,
            flags: ["-h", "--help"],
            default: false,
            nargs: 0,
            choices: null,
          },
        ],
      },
    ],
  });

  await page.routeWebSocket(/\/ws$/, (ws) => {
    current = ws;
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        if (message["topic"] === PLUGINS_TOPIC) ws.send(snapshot(PLUGINS_TOPIC, snapshotData()));
        return;
      }
      if (message["type"] === "input") {
        inputs.push(String(message["text"]));
        ws.send(output("The web plugin is serving", { record: `run-${inputs.length}` }));
        return;
      }
      if (message["type"] === "call") {
        calls.push(String(message["command"]));
        if (options.tabs === true) ws.send(callResult(message["id"], "The API listing ran"));
        return;
      }
      if (message["type"] !== "request") return;
      requests.push(message);
      const { id } = message;
      const name = String(message["name"]);
      const data = (message["data"] ?? {}) as Record<string, unknown>;
      if (name === "web.plugins.get") {
        ws.send(
          loaded && data["plugin"] === "plugins.core.web"
            ? response(id, name, detail())
            : failedResponse(id, name, "unknown_plugin"),
        );
        return;
      }
      if (name !== "web.plugins.set") {
        ws.send(requestError(id, "unknown_request"));
        return;
      }
      if (options.viewOnly === true) {
        ws.send(requestError(id, "view_only"));
        return;
      }
      const setting = String(data["setting"]);
      const next = data["default"] === true ? defaults[setting] : data["value"];
      if (setting === "port" && !(Number(next) >= 1 && Number(next) <= 65535)) {
        ws.send(
          JSON.stringify({
            v: 1,
            type: "response",
            id,
            name,
            ok: false,
            code: "invalid",
            message: "port must be 1 to 65535",
          }),
        );
        return;
      }
      values[setting] =
        setting === "port"
          ? Number(next)
          : setting === "enabled"
            ? next === "true" || next === true
            : next;
      ws.send(
        response(id, name, {
          plugin: data["plugin"],
          setting,
          value: values[setting],
          message: `${setting} is now ${String(values[setting])}`,
        }),
      );
      push();
    });
    if (dropped) held = ws;
    else sayHello(ws);
  });
  return {
    requests,
    inputs,
    calls,
    values,
    unload: () => {
      loaded = false;
      push();
    },
    load: () => {
      loaded = true;
      push();
    },
    drop: () => {
      dropped = true;
      current?.close({ code: 1001 });
    },
    restore: () => {
      dropped = false;
      if (held !== null) sayHello(held);
      held = null;
    },
  };
}
