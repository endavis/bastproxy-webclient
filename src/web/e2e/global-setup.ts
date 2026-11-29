import { existsSync } from "node:fs";

import { chromium } from "@playwright/test";

/**
 * Fail with the command that installs Chromium instead of Playwright's own message. It lives here,
 * not in the config, because knip loads the config.
 */
export default function globalSetup(): void {
  const executable = chromium.executablePath();
  if (!existsSync(executable)) {
    throw new Error(
      `Chromium is not installed (looked for ${executable}). Install it with ` +
        "`uv run doit web_browsers`, or on Linux CI with " +
        "`npx --no playwright install --with-deps chromium`.",
    );
  }
}
