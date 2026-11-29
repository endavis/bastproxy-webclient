import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

// The proxy serves the build under a Content-Security-Policy and from a path chosen at run time:
// no inline scripts or styles, no data: assets, and only relative asset URLs.
export default defineConfig({
  base: "./",
  plugins: [svelte()],
  // `doit web_build` sets the version; a plain `npm run build` or a test run shows "dev".
  define: {
    __CLIENT_VERSION__: JSON.stringify(process.env["BASTPROXY_WEBCLIENT_VERSION"] || "dev"),
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: { polyfill: false },
  },
  // The preview the browser smoke test runs against sends the proxy's client policy, so a runtime
  // violation (an inline style, a data: URL) fails the test. Source: CLIENT_CSP in bastproxy core,
  // src/bastproxy/plugins/core/web/libs/_http.py (core commit a8ee7a9a). style-src is stricter
  // here: the proxy allows 'unsafe-inline' styles, this app must not need them.
  preview: {
    headers: {
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'; font-src 'self'",
    },
  },
  // Svelte's server build has no `mount`; the component tests need its browser build.
  ...(process.env["VITEST"] ? { resolve: { conditions: ["browser"] } } : {}),
  test: {
    environment: "jsdom",
    // palette.test.ts reads colours.css as text; vitest otherwise hands back an empty string.
    css: { include: [/colours\.css/] },
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,svelte}", "scripts/**/*.mjs"],
      exclude: ["src/**/*.test.ts", "scripts/**/*.test.mjs", "src/**/*.d.ts"],
      reporter: ["text"],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
