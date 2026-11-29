import { defineConfig } from "@playwright/test";

const PORT = 4173;

// The smoke test runs against `vite preview` of the built `dist/`, not the dev server, so it
// tests what the proxy serves. `vite.config.ts` gives the preview the proxy's CSP.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  reporter: [["list"]],
  outputDir: "test-results",
  use: { baseURL: `http://127.0.0.1:${PORT}`, browserName: "chromium" },
  webServer: {
    command: `npx --no vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60000,
  },
});
