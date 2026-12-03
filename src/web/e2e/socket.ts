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
