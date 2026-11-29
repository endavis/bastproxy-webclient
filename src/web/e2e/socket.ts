// Frame builders shared by the browser tests that mock `/ws`.

export const hello = (proxy = "9.9"): string =>
  JSON.stringify({
    v: 1,
    type: "hello",
    protocol: 1,
    proxy,
    connection: "c",
    topics: [],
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
