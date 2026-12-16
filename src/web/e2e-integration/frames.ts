import { writeFile } from "node:fs/promises";

import { test as base, expect, type Page } from "@playwright/test";

/** The JSON keys whose values never reach the attachment. */
const SECRET_WORDS = "pass(?:word)?|secret|token|cookie|csrf|session|auth";
const MAX_PAYLOAD = 2000;

/** Replace every secret the suite knows (the passwords) and the value of any secret-looking key. */
function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== "") out = out.split(secret).join("[redacted]");
  }
  out = out.replace(
    new RegExp(`("[^"]*(?:${SECRET_WORDS})[^"]*"\\s*:\\s*)"[^"]*"`, "gi"),
    '$1"[redacted]"',
  );
  return out.length > MAX_PAYLOAD
    ? `${out.slice(0, MAX_PAYLOAD)}...[${String(out.length)} chars]`
    : out;
}

/** A socket URL with its query dropped: a resume URL can carry connection details. */
function bareUrl(url: string): string {
  const at = url.indexOf("?");
  return at === -1 ? url : url.slice(0, at);
}

function describe(payload: string | Buffer): string {
  return typeof payload === "string" ? payload : `<binary ${String(payload.length)} bytes>`;
}

/**
 * `test` with an automatic fixture that records the WebSocket frames every page of the test sends
 * and receives, and attaches them to the report only when the test fails.
 *
 * It uses the passive `websocket` events of the page, not `routeWebSocket`: nothing sits in the
 * path of a frame, so the timing the page sees is the one it has without the fixture. A passing
 * test pays for an in-memory array and nothing else.
 */
export const test = base.extend<{ socketFrames: undefined }>({
  socketFrames: [
    async ({ context }, use, testInfo) => {
      const started = Date.now();
      const lines: string[] = [];
      const secrets = [
        process.env["BPWC_INTEGRATION_PASSWORD"] ?? "",
        process.env["BPWC_INTEGRATION_VIEW_PASSWORD"] ?? "",
      ];
      const hook = (page: Page): void => {
        page.on("websocket", (socket) => {
          const url = bareUrl(socket.url());
          const note = (direction: string, text: string): void => {
            lines.push(`+${String(Date.now() - started).padStart(6)}ms ${direction} ${text}`);
          };
          note("OPEN", url);
          socket.on("framesent", (frame) => {
            note("TX  ", redact(describe(frame.payload), secrets));
          });
          socket.on("framereceived", (frame) => {
            note("RX  ", redact(describe(frame.payload), secrets));
          });
          socket.on("socketerror", (error) => {
            note("ERR ", redact(error, secrets));
          });
          socket.on("close", () => {
            note("CLOSE", url);
          });
        });
      };
      for (const page of context.pages()) hook(page);
      context.on("page", hook);
      await use(undefined);
      if (testInfo.status !== testInfo.expectedStatus) {
        // A file in the test's output directory, which the CI job uploads on failure; a body
        // attachment is kept only inside a reporter's own output.
        const path = testInfo.outputPath("websocket-frames.txt");
        await writeFile(path, `${lines.join("\n")}\n`);
        await testInfo.attach("websocket-frames.txt", { path, contentType: "text/plain" });
      }
    },
    { auto: true },
  ],
});

export { expect };
