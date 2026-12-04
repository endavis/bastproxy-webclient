import { defineConfig } from "@playwright/test";

// The integration test runs against a real proxy that `doit web_integration` starts, so there is
// no web server here. The URL comes from the environment and the config never throws, because
// knip and tsc load it without that environment.
export default defineConfig({
  testDir: "e2e-integration",
  globalSetup: "./e2e-integration/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  reporter: process.env["CI"] ? [["list"], ["github"]] : [["list"]],
  outputDir: "test-results/integration",
  use: {
    baseURL: process.env["BPWC_INTEGRATION_URL"] ?? "",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
});
