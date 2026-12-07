---
title: "ADR-0001: Keep the web app in src/web inside the Python template project"
description: The Svelte web app lives in src/web/ inside the Python template project, with one check per Python check and a CSP check on its build.
date: 2026-11-27
audience:
  - contributors
tags:
  - adr
---

# ADR-0001: Keep the web app in src/web inside the Python template project

## Status

Accepted

## Decision

The web client is a Vite, Svelte 5 and TypeScript app in `src/web/`, inside the Python template project. The Python package (`src/bastproxy_webclient/`) and the app share one repository, one `doit code_check` and one CI run, and nothing else.

- **Layout.** The app is a sibling of the package under `src/`. The wheel packages `src/bastproxy_webclient`, so the app's sources and `node_modules` never ship in it. The built `src/web/dist/` ships as `bastproxy_webclient/web/`, added by the build hook `hatch_build.py` (hatch's `force-include` also applies to editable installs, which then fail in a checkout with no build). A wheel build without `src/web/dist` fails naming `doit web_build`, and `package_build`, `package_publish` and `package_wheel_check` run `web_build` first. The sdist carries the built output too, because `uv build` builds the wheel from the sdist. `bastproxy_webclient.assets_dir()` returns the installed directory.
- **A release zip.** `doit web_zip` writes `dist/bastproxy-webclient-<version>.zip`, everything under one `bastproxy-webclient/` folder. The release workflow builds the web app before packaging, uploads the zip as its own `web-zip` artifact (twine rejects it in `dist`) and attaches the zip, wheel, sdist and SBOMs to the GitHub release.
- **One check per Python check.** ESLint, Prettier, `tsc` with `svelte-check`, Vitest with coverage thresholds, knip, `npm audit`, an npm license allowlist and an npm SBOM mirror ruff, ruff format, mypy, coverage, vulture, pip-audit, pip-licenses and cyclonedx-bom. Each runs inside the Python task it mirrors, so `doit code_check` covers the app. `web_install`, `web_build` and `web_e2e` are listed in `doit code_check` themselves.
- **npm scripts hold the commands.** Each `web_*` doit task is a thin `npm --prefix "src/web" run <script>` wrapper in `tools/doit/web.py`. `web_install` runs `npm ci` and is cached on `package.json` and `package-lock.json`.
- **`web` is a project naming target.** The template names every doit task `<target>_<action>` ([ADR-9033](9033-doit-task-names-lead-with-the-target-they-act-on.md)), and `tests/template/test_doit_naming.py` fails any task whose target is not in `NAMING_TARGETS`. This project adds `"web"` to `NAMING_TARGETS` in `tools/doit/naming.py`, so the web tasks keep their `web_*` names. It is a deliberate one-line divergence from the template; a template sync must keep it.
- **doit provides the pinned Node.** The `web_node` task downloads the official Node build for the version in `.nvmrc` and the current platform from nodejs.org, checks it against that release's checksum file before opening it, and unpacks it into the gitignored `.cache/node/<version>/`. It does nothing when that version is already there, and a changed `.nvmrc` downloads the new one. Every `web_*` task runs npm with that Node first on `PATH` for the task only; nothing system-wide changes. A failed download or a checksum mismatch fails the task and never falls back to a system Node, so the web checks never skip quietly. This replaces the earlier decision that a developer installs Node and a missing `npm` fails `web_install`. CI and the daily check still set up Node from `.nvmrc` (for the npm cache); the web tasks use the downloaded Node there too, so both run the same version.
- **A browser smoke test is part of `doit code_check`.** `web_e2e` runs a Playwright test in Chromium against `vite preview` of the built `dist/`, with the proxy's CSP set as a header and the `/ws` socket mocked, so a runtime CSP violation or a broken terminal view fails the check. Chromium is never downloaded silently: when it is missing, `web_e2e` fails with a message naming `uv run doit web_browsers` (the manual install task) and never skips. CI installs it with its system libraries.
- **The Python tools stop at `src/web/`.** ruff, mypy, bandit, vulture, codespell and pyright exclude it; coverage and mutmut are limited to the package. Tests run each tool and confirm the exclude holds.
- **The build must fit the proxy's CSP.** The proxy serves the app under a Content-Security-Policy from a path it chooses at run time (bastproxy ADR-0025). The Vite config uses a relative `base`, no inlined assets and no module-preload polyfill, and `web_build` fails when `dist/` holds an inline script or style, an event handler, a `data:` URL or a non-relative URL.
- **Licenses.** Every npm package is a pinned `devDependency`. `web_licenses` runs a dependency-free script, `src/web/scripts/check-licenses.mjs`, that enforces an explicit allowlist over `package-lock.json`. It includes MPL-2.0 and MIT-0 (`jsdom`'s `@csstools/*`), because `eslint-plugin-no-unsanitized` and `lightningcss` carry it; both run at build time only.

## Rationale

A separate repository for the app would split one product across two sets of checks, CI and release steps, and the proxy's plugin would still have to learn which build matches which client. Keeping the app in this repository keeps one gate, and the template's tooling (doit, CI, the AI agent workflows) covers it from the first commit.

Placing it in `src/web/` keeps `src/` the place for code that ships, and the excludes keep the Python tools from reading a tree they cannot parse. Mirroring each Python check makes "the app is checked like the package" a table a reviewer can read, and gives a planted violation in each check a test.

Providing the pinned Node and failing when it cannot be provided, instead of skipping, keeps a green `doit code_check` meaning that the whole project was checked. The CSP check on the build catches the one class of failure the app's own tests cannot: output that is correct but that the proxy's policy would block.

## Related Issues

- Issue #7: add the Svelte web app under `src/web/` with doit tasks and CI
- Issue #19: doit provides the pinned Node for the web tasks
- Issue #10: add the output panel and input line, with the browser smoke test
- Issue #8: ship the built client as a release zip and in the wheel
- Issue #136: template sync that adopted the task naming rule; `web` added as a naming target

## Related Documentation

- [Web client](../development/web-client.md)
- [Doit Tasks Reference](../development/doit-tasks-reference.md#web-tasks)
- [CI/CD and Testing](../development/ci-cd-testing.md#pipeline-jobs)
- [bastproxy ADR-0025](https://github.com/endavis/bastproxy/blob/main/docs/decisions/0025-the-web-plugin-serves-pages-and-a-client-websocket-from-one-listener-with-shared-sessions-and-data-providers.md)
