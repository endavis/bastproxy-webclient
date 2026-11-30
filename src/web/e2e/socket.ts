// Frame builders shared by the browser tests that mock `/ws`.

export const hello = (
  proxy = "9.9",
  topics: string[] = [],
  topicHints?: Record<string, unknown>,
): string =>
  JSON.stringify({
    v: 1,
    type: "hello",
    protocol: 1,
    proxy,
    connection: "c",
    topics,
    ...(topicHints === undefined ? {} : { topic_hints: topicHints }),
  });

export const output = (text: string, options: { prompt?: boolean; record: string }): string =>
  JSON.stringify({
    v: 1,
    type: "output",
    spans: [{ text, fg: null, bg: null, bold: false }],
    prompt: options.prompt ?? false,
    record: options.record,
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
