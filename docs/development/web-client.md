---
title: Web client
description: The Svelte web app under src/web/, its checks, its doit tasks and the CSP its build must fit
audience:
  - contributors
tags:
  - web
  - svelte
  - ci
---

# Web client

This is a Python template project with a JavaScript app in it. The app lives in `src/web/`: Vite,
Svelte 5 and TypeScript. The Python package under `src/bastproxy_webclient/` does not import it, and
the wheel carries only its built output, never its sources. [ADR-0001](../decisions/0001-keep-the-web-app-in-srcweb-inside-the-python-template-project.md)
records the layout.

## Shipping the build

`doit web_build` writes `src/web/dist/`. Two files carry it to users (issue #8):

- **The wheel and sdist** hold it as `bastproxy_webclient/web/`. `hatch_build.py`, a hatch build
  hook configured in `[tool.hatch.build.hooks.custom.force-include]` of `pyproject.toml`, adds the
  directory to the wheel and fails the build, naming `doit web_build`, when it is missing. The
  sdist lists `src/web/dist/` under `artifacts`, because `uv build` builds the wheel from the sdist
  and Node cannot run there. The hook skips editable installs, so `uv sync` and `uv run` work in a
  checkout with no build. `doit package_build`, `package_publish` and `package_wheel_check` run `web_build` first.
  `bastproxy_webclient.assets_dir()` returns the installed directory.
- **The release zip** `dist/bastproxy-webclient-<version>.zip` comes from `doit web_zip`, which
  runs `web_build` first. Everything sits under one `bastproxy-webclient/` folder. The release
  workflow attaches it to the GitHub release beside the wheel, sdist and SBOMs.

[Installation](../getting-started/installation.md#install-the-web-client) shows both installs and
the `clientdir` setting.

## Setup

No Node install is needed. `doit` downloads the version in `.nvmrc` itself:

```bash
uv run doit web_node      # downloads the pinned Node into .cache/node/<version>/
uv run doit web_install   # npm ci, from src/web/package-lock.json (runs web_node first)
uv run doit web_build     # builds src/web/dist/ and checks it against the CSP
```

`web_node` fetches the official build for the version in `.nvmrc` and this platform from
`https://nodejs.org/dist/`, checks it against that release's checksum file before opening it, and
unpacks it under the gitignored `.cache/node/<version>/`. It does nothing when that version is
already there, and a changed `.nvmrc` downloads the new one on the next run. Linux and macOS (x64
and arm64) and Windows (x64 and arm64) are supported; another platform fails with a message.

Every `web_*` task runs npm with that Node's `bin` directory first on `PATH`, for the task only, so
npm scripts and their child processes use it too. A system Node is never used and nothing system-wide
changes. A failed download, a missing checksum line or a checksum mismatch fails the task and never
falls back to a system Node: the web checks never skip quietly, because a skipped check would let
`doit code_check` pass without checking the app. `.nvmrc` must hold an exact version such as `22.23.5`.

The cache is kept by `doit code_cleanup`, to avoid downloading about 30 MB again. Delete `.cache/node/`
to remove it. CI still sets up Node from `.nvmrc` with `actions/setup-node` for its npm cache; the
web tasks use the downloaded Node there too, so CI and local runs use the same version.

## One check per Python check

Each web check is the counterpart of a Python one, and runs inside the matching `doit` task.

| Python                | Web (`src/web/`)                                                                              | Task                             |
| :-------------------- | :-------------------------------------------------------------------------------------------- | :------------------------------- |
| ruff                  | ESLint with `typescript-eslint` and `eslint-plugin-svelte`                                    | `web_lint`                       |
| ruff format           | Prettier with `prettier-plugin-svelte`                                                        | `web_format_check`, `web_format` |
| mypy                  | `tsc --noEmit` (strict, twice) and `svelte-check`                                             | `web_typecheck`                  |
| bandit                | `eslint-plugin-no-unsanitized` and `svelte/no-at-html-tags`; CodeQL `javascript-typescript`   | `web_lint`                       |
| coverage              | Vitest with `@vitest/coverage-v8`, thresholds of 90 that fail the run                         | `web_test`                       |
| vulture               | knip: unused files, exports and dependencies                                                  | `web_deadcode`                   |
| pip-audit             | `npm audit --audit-level=moderate`                                                            | `web_audit`                      |
| pip-licenses          | `scripts/check-licenses.mjs` with an allowlist                                                | `web_licenses`                   |
| cyclonedx-bom         | `@cyclonedx/cyclonedx-npm`, to `tmp/sbom-web.json`                                            | `web_sbom`                       |
| `package_wheel_check` | `vite build`, then a CSP check of the output                                                  | `web_build`                      |
| (none)                | The release zip of the built app                                                              | `web_zip`                        |
| (none)                | Playwright smoke, accessibility (axe-core) and layout tests in Chromium against the built app | `web_e2e`                        |

`doit code_format_check`, `code_lint`, `code_type_check`, `code_deadcode`, `deps_audit`, `deps_licenses`, `deps_sbom` and `code_test` depend
on their web task, so `doit code_check` runs them all. `doit code_check` also lists `web_install`,
`web_build` and `web_e2e`, which no Python task covers. The tool commands live in the `scripts` of
`src/web/package.json`; each task is `npm --prefix "src/web" run <script>`. See the
[Doit Tasks Reference](doit-tasks-reference.md#web-tasks).

## The CSP the build must fit

The proxy serves the build under a Content-Security-Policy, from a path it chooses at run time
([bastproxy ADR-0025](https://github.com/endavis/bastproxy/blob/main/docs/decisions/0025-the-web-plugin-serves-pages-and-a-client-websocket-from-one-listener-with-shared-sessions-and-data-providers.md)).
So the output must hold:

- no inline script or style, no `style=` attribute, no `on*=` handler;
- no `data:` URL (`assetsInlineLimit: 0`) and no `modulePreload` polyfill, which is inline code;
- only relative URLs (`base: "./"`): no `http(s):`, `//` or leading `/`.

`web_build` checks `dist/index.html` and the stylesheets for each of these and fails naming what it
found. The check is `_built_index_failures` in `tools/doit/web.py`.

## Licenses

`web_licenses` runs `src/web/scripts/check-licenses.mjs`, a script with no dependencies. It reads
every package in `package-lock.json` and accepts only the licenses in `ALLOWED_LICENSES` at the top
of the script (an SPDX `OR` passes if any side is allowed, `AND` needs every side). A package with a
missing or `UNKNOWN` license fails, and the script names each offender with its path, version and
license. The allowlist is `MIT`, `MIT-0`, `ISC`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`,
`0BSD`, `BlueOak-1.0.0`, `CC0-1.0`, `CC-BY-3.0`, `CC-BY-4.0` and `MPL-2.0`, each approved by the
repo admin. A license outside it is a decision for the repo admin, not an edit to the list. `MIT-0`
comes in with `jsdom` through `@csstools/*`, and `CC-BY-3.0` is the license-data package
`spdx-exceptions`. Four packages are MPL-2.0, a file-level copyleft license, and none ships in the
built app: `eslint-plugin-no-unsanitized` and `lightningcss` (a dependency of Vite) are used at build
time, and `@axe-core/playwright` and `axe-core` (the browser accessibility test) at test time. Every
npm package is a `devDependency`, pinned to an exact version.

## Regenerating the lockfile

Regenerate `package-lock.json` with npm 11: `cd src/web && npx npm@11 install`. npm 9 and 10 crash
while resolving the Vitest peer dependencies. `npm ci`, which `web_install` runs, works on npm 9.

## Keeping the Python tools out of `src/web/`

`npm install` puts Python files (node-gyp) and prose under `src/web/node_modules`, and `src/` is a
scan root for the Python tools. `pyproject.toml` excludes `src/web` from ruff (also with
`force-exclude`, for pre-commit), mypy, bandit, vulture, codespell and pyright. Coverage measures
only `bastproxy_webclient` and `tools`, mutmut mutates only the package, and the wheel packages
only `src/bastproxy_webclient`, plus the built output the build hook adds as `web/`.
`doit package_wheel_check` fails when the wheel holds web app sources or no built output.
`tests/test_python_tool_excludes.py` runs each tool and confirms it skips the app.

## Tests

`tests/test_web_tasks.py` checks the wiring and the CSP check. Its planted-violation tests copy the
app, plant one violation (a lint error, an unformatted file, a type error, `innerHTML`, `{@html}`,
a file under the coverage threshold, an unused export) and run the real npm script; a clean copy is
the control. They need `src/web/node_modules` and skip without it. The CI `coverage` job installs it.

Component tests use Svelte 5 `mount` in jsdom, without `@testing-library/svelte`. Vitest includes only `src/**/*.test.ts` and `scripts/**/*.test.mjs`; the browser test in `e2e/` is Playwright's.

## Socket protocol client

`src/web/src/lib/protocol/` is a typed client for the proxy's `/ws` socket, protocol `v: 1`. It has no
UI: panels build on it. The protocol is described in the
[core web server docs](https://github.com/endavis/bastproxy/blob/main/docs/web-server.md#client-socket).

| File            | Holds                                                                                                                                                                 |
| :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`      | Message types (including `request` and `response`), error codes, call reasons, close codes, the `MESSAGE_FIELDS` table and `parseServerMessage`                       |
| `stores.ts`     | `createLineStore` (the newest output lines, with `push`, `append` and `replace`) and `createTopicStore` (the state of each topic)                                     |
| `connection.ts` | `createConnection`: the socket, reconnects, the heartbeat, calls, requests and subscriptions; `socketUrl`, `CallError` and `RequestError`                            |
| `session.ts`    | `checkSession` (a same-origin fetch of `/data/`: 401 is `expired`, 200 is `valid`, anything else `unknown`) and `loginUrl` (`/login?next=` plus the page's directory) |
| `index.ts`      | The public exports                                                                                                                                                    |

After hello the proxy may send `replay` messages: the recent MUD output, oldest first, possibly several in a
row. The client shows them like `output`. The first replay of each connection replaces the lines, and later
ones append, so a reconnect does not show a line twice. A connection with no replay, or an empty one (replay
turned off, for example), leaves the lines alone.

After an automatic reconnect the client opens `/ws?resume=<record>`, where the record is that of the newest
line it received (live or replayed) and only when it is 32 lowercase hex characters; the first connect and a
`close()` then `connect()` use the plain URL. The first replay of such a socket carries `resumed`. With
`true` it holds only the lines missed since that record, possibly none: the client keeps its panel and
appends the ones it does not hold, so the scroll position stays. With `false` the proxy did not know the
record and sent the whole buffer, which replaces the panel as before. The store keeps at most 5000 lines. See the
[core docs](https://github.com/endavis/bastproxy/blob/main/docs/web-server.md#client-socket).

`createConnection({ url })` returns Svelte stores (`state`, `lines`) and these methods: `connect`,
`close`, `sendInput`, `sendCols`, `call`, `request`, `subscribe`/`unsubscribe`, `watch`, `reportTab` and
`forgetTab`. `reportTab(topic, tab)` sends core's `tab_selected` message (core #1066) and returns whether one
went. It sends once per topic and tab: a tab already reported, a topic the proxy refused as not a
followed view topic, and a socket that is not open send nothing. The memory of what was reported is
cleared on a new socket, on `unsubscribe` of the topic (or the last `watch` stopping), on a
`topic_removed` error and on any error `for: "tab_selected"` (an `unknown_tab` names no tab, so the whole
topic is forgotten); an `unknown_topic` for `tab_selected` also stops reports for that topic until a new
socket or `subscribe(topic)`. Such errors are logged with `console.info` and never touch a topic's
state, `wanted` or `state.message`. `forgetTab(topic, tab)` drops one tab from the memory, so a strip that
leaves a tab and comes back reports it again. `state.topicHints` holds
the provider display hints of the last hello (below) and `state.packages` the plugin packages of the last hello (below). The optional `checkSession` option
(`() => Promise<"expired" | "valid" | "unknown">`, wired in `main.ts` to `checkSession()`) is asked once
when a socket closes before any hello and not with 4001, while the normal retry stays scheduled. Only
`expired` stops the reconnects; `valid`, `unknown` and a rejection keep them going. A result that arrives
after a connect, hello, `close()` or stop is ignored, and one check runs at a time. `state.status` is one of:

- `connecting`: a socket is open and the proxy's hello has not arrived.
- `open`: hello arrived. Topics already subscribed are subscribed again.
- `reconnecting`: the socket closed; `retryInMs` is the wait. The wait is 500 ms, doubling to a cap
  of 30 s, and goes back to 500 ms at the next hello.
- `update-client`: the hello named a protocol other than 1. The client closes and does not retry.
- `session-ended`: close code 4001 (logout or an invalid session). It does not retry.
- `login-expired`: a socket closed before any hello and the `checkSession` option answered `expired`. It
  does not retry; `message` is "Your login has expired." and `lastClose` keeps the close.
- `closed`: the user called `close`.

Every close the proxy or network causes is logged to the browser console (`info` for 1000, 1001 and
4001, `warn` otherwise) with the code, reason, `wasClean`, how long the socket was open and the reconnect
delay. `state.lastClose` keeps the last one (time, code, reason, a description of the code) across a
reconnect, and the status bar shows it as its tooltip. A close the client starts with `close()` is not
logged.

Closes with 1008 (the client fell behind) or 1009 (a message too large) set a message for the user
and reconnect. A call rejects with a `CallError` whose `reason` is the proxy's reason or error code,
`timeout` after 30 s, or `disconnected` when the socket is not open or closes first. Nothing is
queued while the socket is not open (#182): a call or request refused before it is sent rejects with
`NOT_SENT_TEXT` ("Not sent: the connection is not open."), and one that closes in flight keeps its
own message. A socket the heartbeat drops (below) counts as closed, so the same refusals apply. `sendInput` returns false then; `InputLine` keeps the text and shows `NOT_SENT_TEXT`
under the input until the next edit, and every other path (links, menu items, prompts, the Plugin
window's Run, Reload and Unload) shows it in the "Link result" region (`notSentLines()` in
`view/links.ts`). A topic the
proxy removes is not subscribed again; an unknown topic gets an error state; a failed snapshot keeps
the subscription. Output keeps the newest 5000 lines.

`request(name, data?)` makes a request that a proxy plugin added with `web.request.add` (core's
[socket requests](https://github.com/endavis/bastproxy/blob/main/docs/claude/web_system.md#socket-requests))
and resolves with the `data` of the `response`. It is separate from `call`: a response carries any data
and a plugin-defined `code`, which `CallError` cannot hold. It rejects with a `RequestError` whose `code`
is the handler's code, a core code (`error`, `timeout`), the code of an `error` message that carries the
request id (`unknown_request`, `view_only`, `bad_message`), `timeout` after 30 s, or `disconnected` when
the socket is not open or closes first. Calls and requests share one id counter. A `view_only` refusal
sets `state.viewOnly`, as for a call. `parseServerMessage` keeps a failed `response` although the schema's
first `response` variant lists `data` as required: `types.ts` has a per-type list of the fields every
message of that type carries, and an ok `response` without `data` is still rejected.

`watch(topic, onupdate, onsnapshot?)` follows a topic without showing it, so a window can react: it
subscribes on the proxy and calls `onupdate(data)` on each `update` that carries data (not on the
snapshot) and, when given, `onsnapshot(data)` on each snapshot; neither runs when `unavailable` is
set. It returns a function that stops. It is kept apart from `subscribe`:
the proxy subscription is the union of both, `unsubscribe` of a watched topic and a stop of a
subscribed topic send nothing, and after a reconnect a watched topic is subscribed again only if the
hello lists it. Data of a watched topic is kept, so a window opened by an update starts with it.

**Heartbeat.** A socket that goes quiet without closing (a sleeping laptop, a dropped NAT entry, a
half-open link) would otherwise look `open` while every command vanished. After the hello the client
watches the socket. `heartbeatIntervalMs` (default 15000; 0 or less turns the heartbeat off) is how long
the socket may be silent; then the client sends `{"v":1,"type":"ping","id":"hb-<n>"}`, `n` counting up
for the life of the connection object, and waits `heartbeatTimeoutMs` (default 5000). The liveness rule
is that any frame counts as proof of life, not only a `pong`: output, a replay, an update, even an
unparsable or binary frame, since any arrival shows the link works. Frames
that arrive while the client waits postpone the next ping to `interval` after the last one, and a busy
link sends no ping at all. When nothing arrives in the window, `connection.ts` closes the socket with
1000, records a close of code 1006 (`wasClean` false, a description that names the heartbeat) in
`state.lastClose` and the console (`warn`), fails calls and requests in flight with `disconnected`, and
reconnects after the usual backoff (500 ms the first time) with `?resume=` when a record is known. The
`message` is "The proxy stopped answering; reconnecting.". The heartbeat starts at each hello (a second
hello does not start a second chain) and stops on `close()`, on any close or drop of the socket and on
`update-client`. A late `pong` or output on the dropped socket is ignored.

**Probe before send.** `probeAfterMs` (default 3000; a negative value turns it off, as does no
heartbeat) closes most of that window. When `sendInput`, `call` or `request` runs and nothing has been
heard for that long, the client pings at once and holds the command (a ping already out is waited on,
not repeated). Any inbound frame releases the held commands, sent in order; when the 5 s window ends
with silence, every held command is refused with `NOT_SENT_TEXT` and the socket is dropped and
reconnected as above. While commands are held a newly typed one queues behind them even if something was
just heard, so order holds. Something heard within 3 s sends at once as before, with no ping. 3 s: a
shorter threshold would probe nearly every typed command on a quiet MUD, and a longer one widens the
window in which a line is sent into a dead socket (a death in the last 3 s before typing is still not
seen). A probe costs one round trip (about 30 ms on loopback, measured the same as an unprobed send) and
pings stay at least 3 s apart, far inside core's burst of 5 and then 1 per second. `sendInput` returns a
boolean when it decides at once and a `Promise<boolean>` when it holds; `InputLine.svelte` therefore
keeps its text until the line is really sent, clears it only if it still holds that text (not
text typed since), shows `NOT_SENT_TEXT` on a refusal and ignores the same text pressed again while it
waits; `PluginContent.svelte` awaits the result the same way.

A command typed on a link that has died in the last 3 s, or while a drop is still undetected, can still
be lost, and a command in flight when the drop came reaches nobody. Calls and requests in flight reject
with `disconnected`; input already sent is not tracked. After the drop the
refusals are visible as above (`NOT_SENT_TEXT`, and nothing is queued). A proxy older than ping (core
before #1090) answers `error` `unknown_type` with `for: "ping"`; `handleError` swallows it without
setting `state.message` and logs it once per socket with `console.info`, and the answer counts as a
frame, so such a proxy never gets its link dropped for a ping it cannot answer. 15 s and 5 s sit under
core's own limits (the proxy pings every 20 s and closes a client silent for 40 s) so the client notices
first, and 5 s is long enough for a slow link. Browsers throttle the timers of a background tab, so a
hidden tab may notice a dead link later than 20 s; it never notices it wrongly, because the check
compares the clock, not a count of ticks. This heartbeat is the connection's and is not the pop-out
channel's `ping` (below), which asks popped pages for `alive` over a `BroadcastChannel`. The wire
message is described in core's
[web server docs](https://github.com/endavis/bastproxy/blob/main/docs/web-server.md#client-socket).
`connection.test.ts` has the unit tests (a `MockSocket` answers pings unless `answerPings` is false),
`e2e/heartbeat.spec.ts` drives a mocked proxy under Playwright's fake clock (a silent socket, answered
pings, steady traffic, an old proxy) and `e2e-integration/heartbeat.spec.ts` runs in real time against
a real proxy (it answers; a half-open link, with frames dropped both ways, is dropped and recovers).

A plugin can act on its own window with core's `window_action` message (`{v, type: "window_action",
topic, action, value?}`, core ADR-0025). `connection.onWindowAction(listener)` registers a
`(topic, action) => void` listener and returns its unsubscribe function; `App` is the one listener. The
message is checked by `protocol/windowActions.ts` (`parseWindowAction`, which also checks a view-menu
item's `window_action` and `window_value`): `show`, `hide`, `toggle`, `front` and `back` take no value;
`shade`, `lock`, `titlebar`, `tabline`, `resize` and `header_shade` take a boolean or flip the option;
`max_lines` (0 to 1000) and `max_tabs` (0 to 32) take a whole number, 0 meaning no limit; `position` takes
one of nine anchors (`top_left` ... `bottom_right`). A message that fails the check is dropped, and an
unknown topic is ignored.

### The vendored schema

`socket-v1.schema.json` is a byte-for-byte copy of core's JSON Schema, and
`socket-v1.schema.source.json` records the core repository, path, commit and sha256 it came from.
Prettier skips the copy (`.prettierignore`), because reformatting it would break the byte match.
Core has no release tags yet, so the copy is pinned to a commit; vendor from a tag once it has them.

`schema.test.ts` checks the copy's sha256 against the source file, and checks every constant and
the `MESSAGE_FIELDS` table in `types.ts` against the schema, so a drift fails `doit code_check`. With
`BASTPROXY_CORE_DIR` set to a core checkout it also checks the copy against core's file:

```bash
BASTPROXY_CORE_DIR=/path/to/bastproxy uv run doit web_test
```

The hello's optional `topic_hints` is read by `protocol/hints.ts` (`parseTopicHints`), which keeps
only the well-formed keys of each topic's hints and never rejects the hello: a bad hint costs the
hint, not the connection. `schema.test.ts` checks `HINT_KEYS` against the schema's `providerHints`.

The hello's optional `packages` (`{name, version, url?}`, sorted by name, left out when empty) is
read leniently by `parsePackages` in `protocol/types.ts`; `CHECKS.hello` does not look at it, so a bad
value never rejects a hello. A non-array gives none; an entry is dropped unless `name` and `version`
are strings of 1 to 100 characters; a `url` is kept only when it is at most 300 characters and parses
as an `https:` URL with a host, otherwise it is dropped and the entry stays (the schema does not
enforce https, so the client does). `schema.test.ts` checks `PACKAGE_KEYS` and the length limits
against `$defs/package`.

An output span may carry a `link` (`$defs/outputSpan`, `$defs/link`, core ADR-0030); `schema.test.ts`
checks `OUTPUT_SPAN_KEYS` and `LINK_KEYS` in `types.ts` against them. `LINK_KEYS` includes `prompt`
(core #1066 re-vendor); the client sends `tab_selected` (`{v, type, topic, tab}`), and `ERROR_CODES`
lists `unknown_tab`.

`src/web/src/lib/protocol/views/window-menu.json` (the example view with window-action menu items) is vendored like the other
examples but is checked by `windowActionsSchema.test.ts`, not listed in `VIEW_FILES`: that test checks
its sha256 and, with `BASTPROXY_CORE_DIR` set, its bytes, and checks the constants in
`protocol/windowActions.ts` and the `window_action` fields in `view/model.ts` against both schemas.

To re-vendor: copy [core's schema](https://github.com/endavis/bastproxy/blob/main/src/bastproxy/plugins/core/web/schema/socket-v1.schema.json)
over the copy, update `commit` and `sha256` in the source file, then update `types.ts` until the schema tests
pass.

The view format (core ADR-0028) is vendored the same way: `view-v1.schema.json` and the example views
`views/{text,table,tabs,tabs-selected,header-footer,full,countdown,menu,badge,details,copy,tooltip,submenu,prompt}.json`, each with a `*.source.json` holding the core
repository, path, full commit and sha256. `.prettierignore` skips the schema and the examples but not
the `.source.json` files. `schema.test.ts` checks each file's sha256 and, with `BASTPROXY_CORE_DIR`
set, its bytes against core. It also checks the renderer's constants in `view/model.ts`
(`VIEW_VERSION`, `NODE_TYPES`, `ALIGNS`, `SPAN_KEYS`, `MENU_ITEM_KEYS`, `SUBMENU_ITEM_KEYS`, `MAX_MENU_ITEMS`, `MAX_COPY_TEXT`, `MAX_TOOLTIP_TEXT`, `BADGE_SPAN_KEYS`, `PROMPT_FIELD_KEYS`, `PROMPT_CHOICE_KEYS`, `MAX_PROMPT_FIELDS`, `MAX_PROMPT_CHOICES`, `MAX_PROMPT_MULTI_CHOICES`, `MAX_PROMPT_NAME`, `MAX_PROMPT_TEXT`) against the schema, so a new node type, span
key, badge span key or menu item key in core fails `doit code_check` until the renderer knows it. To re-vendor, copy each file from the new
core commit, update `commit` and `sha256` in its source file, then fix `view/model.ts` until the tests
pass. The example views are also the renderer's test inputs.

## Terminal view

`App.svelte` is the terminal view on the protocol client: a menu bar (Window, then Help with About, Proxy pages and Data index), the output
panel, the input line and the status bar below it. The title stays in the page as a visually hidden
`h1`. `main.ts` creates the connection with `createConnection({ url: socketUrl(window.location), checkSession })` and
passes it to `App` as the required `connection` prop; `App` calls `connect()` when it mounts and
`close()` when it unmounts. Tests give it a connection on a fake socket. After a page reload the panel shows
the proxy's replay of recent output, then live output.

| File (`src/lib/terminal/`)          | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OutputPanel.svelte`                | `role="log"` over the lines, a distinct `.prompt` line, auto-scroll while at the bottom (kept by a follow-up scroll a frame later and a `ResizeObserver`), a "Jump to newest" button after the reader scrolls up, the character-grid measurement and the clickable links (see Output links below)                                                                                                                                                                                                                                                                                                                                                                                       |
| `InputLine.svelte`                  | A labelled input: Enter sends, ArrowUp and ArrowDown walk the history (200 lines, with the draft kept), a notice when the send fails or the session is view only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `focus.ts`                          | `focusInput()` and the `keepFocus` attachment on the input line (see Focus below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `../menu/Menu.svelte`               | The menu bar's dropdown: `aria-haspopup`/`aria-expanded`, arrow, Home, End, Escape and Tab keys, closes when the focus leaves. An entry is an action or a group with `items` (types in `menu/items.ts`, with `separatorBefore` to draw a `role="separator"` line above an entry and `prependUnique` to put extra items first); a group opens a nested `role="menu"` with Right, Enter, Space or a click, Left or Escape closes it, and a list that would run off the viewport opens the other way (`flip-x`/`flip-y` classes, never a style attribute). Groups nest to any depth. With `at: {x, y}` it is a point menu: no button, open on mount, `position: fixed` at the point (`placeAtPoint` in `placement.ts` keeps it inside the viewport, set with `style:left` and `style:top` only), the list named by `label`, the browser's context menu prevented and `onclose(how)` called once, with `escape`, `select` or `leave`, when it closes itself                                                                                                        |
| `../menu/AboutDialog.svelte`        | A native `<dialog>` opened with `showModal()`: one `<table>` (caption, `Component`/`Version`/`Link` column headers) with a row for the web client, the proxy ("not connected" without a version) and one per loaded plugin package (`packages` prop, from `state.packages`); each row's Link cell holds its repository link (`bastproxy-webclient on GitHub`, `bastproxy on GitHub`) or an https `<name> home page` link, and is empty for a package without a url; a small "dev" tag beside the web client, proxy or package version that `isDevVersion` (`lib/version.ts`) finds to be a `.dev` or `+local` build, and an x close button; Escape and a click on the backdrop close it |
| `../windows/`                       | The data windows (see Data windows below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `StatusBar.svelte`                  | The connection status, the connection message, the login notice and, on `login-expired`, a "Log in" link (`loginHref`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `LoginExpiredDialog.svelte`         | A native `<dialog>` opened with `showModal()` when the status becomes `login-expired`: a "Log in" link (focused) to `/login?next=<the page's directory>`; x, Escape and the backdrop close it, and the status bar keeps the link                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `palette.ts`, `colours.css`         | The xterm 256-colour palette; `colours.css` is generated from `paletteCss()` and a test fails when they differ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `spans.ts`, `history.ts`, `size.ts` | `spanClass`, `createHistory` and `gridSize`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

- **Output batching.** `createLineStore().push` collects live lines and publishes them once per
  animation frame (`requestAnimationFrame`, or a 16 ms timeout without one), so a burst of output costs
  one array copy, one keyed `{#each}` diff and at most one scroll per frame. Reading the store
  (`subscribe`, so `get(store)`) publishes waiting lines first; `append`, `replace` and `clear` stay
  synchronous, so replay handling in `connection.ts` is unchanged. The scheduler is the second argument
  of `createLineStore`, which tests use to step frames. `.line` has `content-visibility: auto` with
  `contain-intrinsic-block-size`, so off-screen lines of a full 5000-line panel skip layout and paint.
- **Pinning.** The panel stays pinned unless the reader scrolls up. `OutputPanel` remembers where it last
  scrolled to (`lastTop`); a scroll event that lands above that spot unpins, while one that does not
  (the layout growing under the panel, as wrapped lines finish laying out) leaves the panel pinned,
  and reaching the bottom pins again. A scroll to the end schedules at most one `requestAnimationFrame`
  follow-up that scrolls again only if the panel is still pinned and not at the bottom, and a
  `ResizeObserver` on the panel scrolls to the end on a resize while pinned.
- **Colours.** A span gets CSS classes (`fg-N`, `bg-N`, `bold`) from `colours.css`. There are no inline
  styles and no `{@html}`: span text goes in only through `{span.text}`, so `<b>` in MUD output stays
  literal text. The proxy already sends spans, so nothing parses ANSI.
- **Fonts.** Two roles, each defined once as a custom property on `:root` in `App.svelte`:
  `--font-content` (monospace) for the output panel, the input line and window content (`.body` in
  `WindowShell.svelte`, so views, hinted fields and raw data), and `--font-interface` (system sans-serif,
  also set on `html, body`) for menus, dialogs, titlebars, tabs and the view tab strip. A window can
  override its own content font and size (see Per-window font); without a choice `--font-content` applies.
- **Output font.** The menu bar's **View** menu (between Window and Help) holds one **Font** group, built
  with `fontMenu` from `windows/font.ts`, so it has the same **Type** and **Size** submenus and the same
  Defaults as a window's. A choice applies to the output panel's `.output` and to `#mud-input` through
  `applyFont` (CSSOM), then returns the focus to the input. The size is a percentage of 14px: the 14px
  sits on `.wrap` in `OutputPanel` and `.input-line` in `InputLine`, and the input's notices use `1rem`.
  The link-result strip keeps its fixed 14px. `OutputPanel` measures the grid again when the font
  changes and when its box resizes, so a new `cols` message follows a size change. The choice is saved in
  localStorage under `bastproxy-webclient.output-font` (`lib/terminal/outputFont.ts`, a JSON object with
  `fontFamily` and `fontSize`; empty removes the key). The key is outside the
  `bastproxy-webclient.window.` prefix, so `hasSavedWindows` ignores it. Each half is checked with
  `isFontFamily` and `isFontSize` on load, and an invalid half is dropped. Saved layouts do not include
  it: the output font is its own scope in the Appearance dialog (see Appearance dialog) and never
  inherits the global defaults. Data windows and the interface font are unaffected. **View** also holds
  **Appearance...**, after Font, which opens that dialog on Global.
- **View only.** `ConnectionState.viewOnly` is set from `hello.view_only` (a required boolean in the
  socket schema) and is also true after any `view_only` error, including one that rejects a call.
  The input is disabled with a notice while it is true.
- **Login.** Without a session `/ws` answers 401, which the page sees as a close before any `hello`; an
  ended session closes with 4001. The status bar then tells the user to run `#bp.core.web.login` and
  open the link it replies with. It does so on `session-ended`, and on `reconnecting` when no `hello`
  has arrived since the page loaded. When a close comes before any hello, the client also asks `/data/`
  (see `checkSession`): a 401 means the login expired, the status becomes `login-expired`, the reconnects
  stop and `App` opens the Login expired dialog, whose link goes to `/login?next=/webclient/` in
  production. The page does not redirect on its own. The check needs no core change.
- **Client version.** `doit web_build` passes the installed package version (the hatch-vcs version) to
  npm as `BASTPROXY_WEBCLIENT_VERSION`; `vite.config.ts` bakes it in as `__CLIENT_VERSION__` and
  `lib/version.ts` exports it. A plain `npm run build` or a test run shows `dev`. After the build,
  `web_build` fails when no script in `dist/assets/` holds the version string.
- **Window size.** The client sends `cols` and `rows` when the status becomes `open` and when the
  window resizes, measured from a hidden 10-character span in the output font. A size equal to the last
  one sent is not sent again; the record clears when the status leaves `open`, so a reconnect sends it.

### Output links

A span of proxy output may carry a `link` (`command` and optional `args`). `OutputPanel` renders such
a span as `<button type="button" class="link">` and a plain span as before. A link is checked with
`parseLink` (`view/model.ts`): a malformed one (not an object, no or an empty `command`) costs only the
link, and the text shows as a plain span. A click, or Enter or Space on the focused button, runs
`callLink` (`view/links.ts`), the call path shared with view links and view menu items: it calls
`connection.call(command, args)` once, so session permissions apply. `App` passes the connection's
`call` as the panel's `call` prop. The result shows in a `role="status"` line named "Link result"
below the output, present only once a link has run: the reply lines on success; on a `CallError` its
reply lines, else its message. A view-only session is not disabled, so the proxy's own refusal shows
there. Without a `call` it says "Links need a connection." Afterwards the focus returns to the input.

Escape pressed in the input line clears the result (`OutputPanel` listens on the window and acts only
when the target is the input line, no overlay is open and the press is not already `defaultPrevented`);
the input keeps its text and focus. With no result shown Escape is left alone.

The result clears on the next activity: when the user sends a command (`InputLine` calls
`noteInputSent()` from `terminal/activity.ts` after a successful send; a refused send does not
clear it) and when a different last line arrives in the panel (a re-render with the same last line
keeps it). A × button (`aria-label` "Dismiss link result") in the status line clears it by hand.

The reply to a link in a view window, or to an item of a window's menu, shows here too (#164): a
view window has no status line of its own. `ViewRenderer` and `PluginViewTab` call `showLinkResult`
(`view/linkResult.ts`, a listener set like `terminal/activity.ts`) with the reply lines, and
`OutputPanel` listens with `onLinkResult` and sets the same result, so every rule above applies,
Escape included. A window popped out into its own tab has no output panel: `PoppedWindow` relays the
reply to the main page (see the popout channel below).

A link may carry a `prompt` (core #1069, #172; see Prompts under the view format): `OutputPanel` runs it
through `promptLink` (`view/prompt.ts`) before `callLink`, with the span's text as the dialog's title.
Cancelling the dialog runs nothing and leaves the result as it was. `parseLink` drops a link whose
`prompt` is malformed, so its text shows as a plain span. An output link has no shown tab, so a
choices field there starts on its `default` (core refuses `default_selected_tab` on one).

A primary mouse press on a link calls `preventDefault()` and clears the selection, so a drag that
starts on a link selects no text and the link does not take the focus. CSS `user-select: none` is not
used: it would drop the link text from a copied range. Replayed lines keep their links, since
`connection.ts` passes spans through.

### Link tooltips

A link carries an optional `hint`, the full command line it runs (for example
`#bp.test.cookbook.greet Ann`; one line, 1 to 1024 characters), and so does a view menu item that has
a command (`LINK_KEYS`, `MENU_ITEM_KEYS`; `parseLink` drops a hint that is not a one-line string and
keeps the link). The output link button (`OutputPanel`), the view link button (`ViewSpans`, inside
`ViewRenderer`) and the window menu item (`DataWindow` passes `hint` to `Menu`) show it as `title`
and also set `aria-description`, so a screen reader reads it as a description. The accessible name
stays the link or label text: no `aria-label` or `aria-labelledby` is set. `linkTitle` (`view/links.ts`)
picks the text: the hint, else the `command` and `args` joined with spaces (for an older proxy). A
display-only menu item has no command, so it gets neither attribute. `aria-description` is missing
from Svelte's element types, so `vite-env.d.ts` declares it.

A span may also carry a `tooltip` (core #1060; see Tooltip under the view format). On a link or a copy
button `withTooltip` (`view/links.ts`) puts the tooltip above the hint, one line break between, in both
`title` and `aria-description`; the hint stays.

## Data windows

The proxy sends a `topics` message (`{"v":1,"type":"topics","topics":[...],"topic_hints"?,"packages"?}`)
to every socket when providers come or go. It replaces `connState.topics`, `topicHints` and `packages`
as a whole; a left-out `topic_hints` or `packages` means none, as in `hello`. A topic that is newly
listed and watched or wanted is subscribed again, as `hello` does. A `topic_removed` error also drops
the topic from `connState.topics`. The Window menu and the open windows follow `connState.topics`, so
a removed topic's window closes at once. Its saved layout stays, with `open` still true: `App` only
drops the topic's "held until change" mark (`topicRemoved`), it does not call `closeWindow`. When the
topic is listed again the window returns at its saved rect and subscribes again.

Window actions (above, core ADR-0025) are carried out by `App.runWindowAction`. `show`, `hide`, `toggle`, `front` and `back` use the same handlers as the Window menu, and `position` calls `anchorRect(rect, anchor, viewport)` in `geometry.ts`, which clamps the window to the viewport and places it at one of nine anchors. `windowOptionPatch` in `actions.ts` turns the option actions into a patch of the stored state. A topic that is not listed is ignored, and a popped-out topic takes option patches only. Each option shows in `WindowShell`:

- `locked` blocks the user's drag and keys (not `position`) and adds `.locked` to the title bar;
- `titlebar: false` hides the title bar (its menu stays under **Windows > topic > Options**);
- `tabline: false` hides the tab strip and `maxTabs` shows only the first tabs through `visibleTabs(tabs, active, max)` in `tabs.ts`, keeping the active tab visible;
- `resizable: false` removes the resize corner;
- `maxLines` shows the newest lines of a text view (`lineLimit.ts`);
- `headerShade` makes shading keep the view header showing (`ViewRenderer`'s `headerOnly`), so a shaded window peeks at its header and no more.

The **Window** menu, before **Help**, has a **Windows** group that lists `connState.topics` (the topics
of the last `hello`, replaced by each later `topics` message), one group per topic holding a checkable **Enable** (`menuitemcheckbox`,
`aria-checked`) and **Options** (see Window menu below); with no topics **Windows** holds one disabled
"No topics" item. Checking **Enable** opens a floating `DataWindow` that calls
`connection.subscribe(topic)`; unchecking it or the close button calls `connection.unsubscribe(topic)`,
and a `topic_removed` closes it. The client
knows nothing about what a topic holds: `DataView.svelte` renders any JSON as text (an object as a
definition list, an array of objects as a table, other arrays as a list, `null` as `null`), never with
`{@html}`.

One topic has its own renderer: core's `client.mapper.local` (the rooms around the character) is
drawn as an SVG map by `DataWindow`, so the main page and a popped-out tab both show it. `DataWindow`
checks the topic after the view branch; data that does not parse as a local map falls back to
`DataView`. The map lives in `src/lib/map/`: `localMap.ts` is the pure model (`parseLocalMap`,
`drawLocalMap`, `viewBox`, `withLocalMapHints`) and `LocalMap.svelte` renders it, measuring its box
with a `ResizeObserver`. The geometry is the area page's (the core mapper plugin's page code): a 88 px pitch, a 32 px
box, 18 px exit stubs. The map draws the character's level only (z 0, where the current room is at
`pos` 0,0,0); an exit to another level gets an up or down mark. Room fills come only from the
`colors` map core sends, with `#222222` for a terrain it lacks; the client has no colour table of
its own. `App` and `PoppedWindow` pass the topic hints through `withLocalMapHints`, which gives the
topic the title "Local Map" unless the proxy sets one.

**Zoom.** The window record has `mapZoom`, an integer level from -6 to 11 (`isMapZoom` in
`map/panZoom.ts`); level 0 is stored as absent, a bad stored value is dropped and the rest of the
record kept, and older records load. It is in the layout with the other options, and in the pop-out
patch (`PATCH_KEYS`). `App` passes `mapZoom` and an `onmapzoom` callback to `DataWindow`, which hands
`zoom` and `onzoom` to `RoomMap` or the bare `LocalMap`; `PoppedWindow` does the same with its own
patch. The pan is never stored. The pan, the wheel, the drag and the glide live in `LocalMap`.

**Runs.** A run that starts anywhere brings the map back. `map/runFeed.ts` holds the topic
(`RUN_TOPIC`, `client.mapper.run`) and `followRuns(source, onrun)`, the rule from
the core mapper client page ("I want to know when a run starts"): a snapshot only remembers its `id`
(or null), and an update is a start when its `id` is not null and differs from the remembered one. It
takes a `Pick<Connection, "watch">` and returns what `watch` returns. `DataWindow` follows it for
`client.mapper.local` only while the window is open and the state's `topics` lists the run topic: one
`$effect` copies that into `runsListed`, a second follows runs while it is true and calls the map's
`glideBack` (`RoomMap` exports it, and `DataWindow` reaches the bare `LocalMap` the same way). It is
an effect and not a callback of the state subscription because the connection patches its state
before it subscribes its watchers, so a callback there would subscribe twice. When the mapper
reloads, the proxy removes the topic, the window stops following, and it follows again once the topic
is listed, with a fresh snapshot. An older proxy does not list the topic, so `watch` is never called
and the window behaves as before. `App` filters the run topic out of the Windows menu, as it does
`web.plugins.state`. The window keeps its own glide after an accepted click: the proxy does not
report a goto to the room the character is already in, so the feed would say nothing, and a
`glideBack` while a glide runs is ignored, so the two never fight.

A session that may send requests acts on the map. `DataWindow` renders `RoomMap.svelte` in place of
the bare `LocalMap` when its source has `request` and `state` (the `Connection` that `App` and
`PoppedWindow` pass has both; a source without them, or a view-only session, gets the bare map: no tab stop,
handlers, menu or dialog). `RoomMap` turns pointer and key input into `client.mapper.*` requests
(`requests.ts`, shaped like `layouts/layouts.ts`): `goto`, `walkto`, `stop`, `room` and `note`. The rules
live in `gestures.ts` (the pointer and key listeners, one attachment on the focusable surface):

- A plain primary click on a room sends `goto`, unless the press moved more than 4 px (10 px for a
  touch), ended on another room, was the second click of a double click, or began while a menu was
  open (the press dismisses it).
- Ctrl+click anywhere sends `stop` and never `goto`. macOS reports Ctrl+click as a `contextmenu` with
  `button === 0`, which counts as stop once per press.
- A right-click on a room, the ContextMenu key, Shift+F10 or a 500 ms touch press opens the menu. The
  click after a long press is swallowed and Android's own `contextmenu` for it is ignored. A
  right-click on empty space keeps the browser's menu.
- The surface is one tab stop (`role="application"`, the keys in its `aria-label`). Arrows move a
  cursor with `cursor.ts` (`nextRoom`: the visible room in that direction with the smallest sideways
  offset), Home returns to the current room, Enter sends `goto` and a printable key goes to the input
  line. `LocalMap` draws the cursor with its `selected` prop, and every room `<g>` carries `data-uid`.

`WindowShell` owns the focus (`data-owns-focus`), so `keepFocus` ignores clicks and keys inside the
window; `RoomMap` therefore calls `focusInput()` itself after a mouse action and when a menu or dialog
closes, and focuses its surface instead after something the keyboard opened. The menu, the message
line and the dialogs are siblings of the surface, not children, so events inside a `<dialog>` never
reach its gestures. The message line (`role="status"`, with a `role="alert"` for errors, never a timer)
shows the proxy's `message` as text; `unknown_request` says the proxy does not support the request.

The room menu is `Menu.svelte` in its point mode (see the `Menu.svelte` row) built by `roomMenu.ts`
from a handlers object. The room is captured when the menu opens, so a map update never retargets
it. **Room details...** shows the `room` reply in `RoomDetailsDialog.svelte`
(`DataView` over the reply without its empty values). **Edit note...** opens `RoomFormDialog.svelte`,
a form dialog with one multi-line field: the note is read first, the field and Save stay off until
that succeeds, the text is sent as typed (up to 2000 characters) and an empty text removes the note.
A failed save keeps the dialog and the typed text and shows the error inline.

The details of the map are pure modules beside `localMap.ts`: `exitLines.ts` (whether a compass exit
fits, which is only a room exactly one cell away in its direction, and the lines and arrowheads between two rooms), `roomInfo.ts` (`isPkRoom`, `kindFill`, the tooltip,
the line colours) and `visits.ts` (the page-wide history behind the recent line; `DataWindow` records
each room the character enters and `LocalMap.svelte` reads it through the shared one-second `clock`).
`parseLocalMap` sets `detailed` when the data has its own `area` or `areas` key; without it an older
proxy gets the map of before (no heading, long tooltip, room list, misfit stub, recent line or
no-recall outline). Each room is a `<g class="room" data-uid>` with one `rect`; the outlines are `rect.ring` shapes
outside the group, so each carries the same `data-uid` and `gestures.ts` resolves a pointer on either
(`g.room, rect.ring`); arrowheads and stubs belong to no room. Everything from the proxy is
drawn as text with presentation attributes, never `{@html}` or an inline style (the CSP).

**Edit and plugin entries.** Each time the menu opens, `RoomMap` sends `client.mapper.actions` with the
room's uid (`listActions`). A reply for an older menu is dropped. On success `roomMenu.ts` gets a third
argument and adds, after a separator, **Change exit destination**, **Rename custom exit** (only when
an exit is not one of the 20 plain names), **Ignore exit mismatches here** (checked when the room's flags
hold `ignoreexits`; it sends the opposite), **Delete exit** and **Delete room...**, and after another
separator one entry per plugin action. `unknown_request` and `view_only` add nothing and show nothing;
any other failure adds nothing and shows its message. The requests are `exitchange`, `exitrename`,
`ignoreexits`, `exitdel`, `purge` and `action` in `requests.ts`. Their values travel in the request
data; no command line is built from them. Deleting an exit is not confirmed; deleting a room opens a
confirmation naming the room, with the focus on Cancel, and its result names the backup.

`actions.ts` knows no action by name. `parseActions` drops a malformed action and one with a required
argument of a type it cannot draw; `actionForm` builds one field per argument (`exit`, `int`, `text`
or `bool`), prefilled from the action's `current` in either shape, `{arg: value}` or
`{dir: {arg: value}}`, read with `Object.hasOwn`; choosing another exit refills the other fields;
`actionArgs` builds the `args` (an int as a number, an empty optional left out). An action with no
arguments runs at once. Labels key the menu and Svelte throws on a repeat, so `roomMenu.ts` cuts a
label to 60 characters and makes it unique with the action name or a counter, never dropping it.
`RoomFormDialog` takes a `model` of typed fields (or none, for a confirmation) next to its note
text area; a failed request keeps the dialog and the typed values and shows the error inline, and a
result for a dialog closed meanwhile goes to the message line.

| File (`src/lib/windows/`) | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `geometry.ts`             | `Rect`, `clampRect` (inside the viewport, at least 160x80), `defaultRect` (right-aligned, cascading), `moveBy`, `resizeBy`, `fitWidth` (set a width, then clamp) and `applyRect`                                                                                                                                                                                                                                                                        |
| `actions.ts`              | `windowOptionPatch(state, action)`: the stored-option change a window action makes (shade, lock, titlebar, tabline, resize, header_shade, max_lines, max_tabs), with a default stored as absent, or null for an action that is not an option |
| `storage.ts`              | `browserStorage()` (null when the browser refuses `localStorage`), `loadWindow` and `saveWindow`, which never throw; `parseWindowRecord` (an untrusted value to a `WindowRecord` or null, shared with the layouts) and `hasSavedWindows` (any `bastproxy-webclient.window.*` key exists)                                                                                                                                                                |
| `windowStore.ts`          | `createWindowStore(storage)`: a readable map of topic to `WindowState` with `restore(topics)`, `set`, `patch`, `patchAll` (patch and save every known topic), `raise`, `lower`, `snapshot()` (every window as a stored record) and `apply(records)` (set those windows, close the open ones that are not in them, save the changes); `toRecord` and `fromRecord` convert a state; the one place that loads and saves per-window state, which `App` uses |
| `appearance.ts`           | `Appearance` (font type and size, colours, transparency, all optional), `parseAppearance`, `isEmptyAppearance`, `loadAppearance` and `saveAppearance` (the global defaults, never throw, an empty value removes the key), `effectiveAppearance(defaults, own)` (a window's own value over the global one), `ownAppearance` and `appearancePatch`                                                                                                        |
| `AppearanceDialog.svelte` | The Appearance modal: a scope select, font type and size, colours, transparency, Reset, Cancel and OK. It is controlled: every edit calls `onchange(scopeId, next)` and `App` applies it at once                                                                                                                                                                                                                                                        |
| `colors.ts`               | `COLOR_PARTS`, `parseColors` and `mergeColors` (validation), `isTransparency`, `colorMenu` (the Color group), `transparencyMenu`, `drawnParts` (which parts a window draws) and `applyColors` (the `--window-*` custom properties through the CSSOM)                                                                                                                                                                                                    |
| `menu.ts`                 | `windowMenu(input)`: a window's whole menu as items, the plugin's items first and then the Layer, Auto and Appearance groups; `WindowShell` builds its menu with it                                                                                                                                                                                                                                                                                     |
| `font.ts`                 | The fixed list of font families (id to CSS), the size limits, `isFontFamily`, `isFontSize`, `fontMenu` (the Font group, with Type and Size submenus) and `applyFont`                                                                                                                                                                                                                                                                                    |
| `autosize.ts`             | `measureWidth(section, body)`, `measureTitleWidth(section, title)` and `measureHeight(section, body)`: the width the body needs, the width the title bar needs and the height the body needs, for auto-size                                                                                                                                                                                                                                             |
| `tabs.ts`                 | `WindowTabs` (the content's side of the tab contract: `declare` and `follow`), `WindowTab` (`id`, `label`, `spans`), `pickActive`, `savedTab`, `pickTab` and `sameTabs`                                                                                                                                                                                                                                                                                 |
| `../view/lineLimit.ts`    | `setLineLimitContext`/`lineLimit` (the window's `max_lines` for the view inside it) and `newestLines`, which keeps the newest lines |
| `WindowShell.svelte`      | The window chrome: title bar (with an optional `badge` after the title), drag, resize, keyboard, menu, shade, close, tab bar, the hidden colour input and the CSSOM geometry, font and colours. Content goes in its `children` snippet, which receives a `WindowTabs`                                                                                                                                                                                   |
| `testing/`                | `TabbedContent.svelte`, `TabbedShell.svelte` and `RenamableShell.svelte` (a `TabbedShell` with `rename(next)`, to change the title after mount), fixtures for the shell's tests                                                                                                                                                                                                                                                                         |
| `../map/`                 | The local map: `localMap.ts` (model) and `LocalMap.svelte` (SVG renderer, with `data-uid` on each room and a `selected` cursor), used by `DataWindow` for the topic `client.mapper.local`; `RoomMap.svelte` (the surface, menu, message line and dialogs), `gestures.ts`, `panZoom.ts` (zoom and pan arithmetic), `panGestures.ts` (wheel, drag and pinch), `runFeed.ts` (the run topic and its rule), `cursor.ts`, `requests.ts`, `roomMenu.ts`, `actions.ts` (plugin action forms), `RoomFormDialog.svelte` and `RoomDetailsDialog.svelte` make it act on the proxy's mapper requests |
| `DataView.svelte`         | The recursive renderer                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `countdown.ts`            | `remainingSeconds(endEpochS, nowMs)` (never below zero), `formatRemaining(seconds, format)` (`auto`: `m:ss`, `h:mm:ss` from an hour; `mm:ss`: total minutes, two digits at least; `h:mm:ss`: always hours) and `COUNTDOWN_FORMATS`                                                                                                                                                                                                                      |
| `clock.ts`                | `clock`, a readable of the current time in ms that ticks every second; one interval for the page, running only while something is subscribed                                                                                                                                                                                                                                                                                                            |
| `empty.ts`                | `isEmpty` (`null`, `undefined`, `[]`, `{}`) and `isRecord`, shared by `HintedView` and the app's hide rule                                                                                                                                                                                                                                                                                                                                              |
| `HintedView.svelte`       | Renders data by a topic's `fields`, `countdown` and `empty` hints; other data falls back to `DataView`                                                                                                                                                                                                                                                                                                                                                  |
| `DataWindow.svelte`       | The topic subscription and the pending, ready, unavailable and error bodies, rendered inside a `WindowShell`; it passes `autoOpen` and `onautoopen` (only for a topic with `open_on_change`) to the shell, the view's `menu` items as `trailing` and its `badge` as `badge`, and renders a view with `ViewRenderer`                                                                                                                                     |

| File (`src/lib/view/`)                 | Holds                                                                                                                                                                                                                                                                                                                                                                                            |
| :------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model.ts`                             | The view types (the prompt field `kind` and its colour code check: `PROMPT_FIELD_KINDS`, `PROMPT_COLOUR_PATTERN`, `isColourCode`; menu items and the badge included: `ViewMenuItem`, `ViewBadgeSpan`, `MENU_ITEM_KEYS`, `SUBMENU_ITEM_KEYS`, `MAX_MENU_ITEMS`, `BADGE_SPAN_KEYS`, `MAX_COPY_TEXT`, `MAX_TOOLTIP_TEXT`, `PromptField`, `parsePrompt`, the `PROMPT_*` and `MAX_PROMPT_*` constants, and `DetailsNode`), `isView`, `parseView` (typed nodes; unknown or malformed parts skipped with a `console.warn`), `badgeText`, `viewSpanClass`, `spansText`, `windowTabs` and `applyWidth` |
| `contrast.ts`                          | Pure WCAG helpers (`luminance`, `contrastRatio`, `pickText`) and `badgeChip(fg, bg)`, the fill and text colour of a badge chip                                                                                                                                                                                                                                                                   |
| `ViewRenderer.svelte`                  | Header, body and footer, the window tab declaration and the link reply (published with `showLinkResult`); `runLink(link)` runs a link's call the way a click does, for the window menu's items                                                                                                                                                                                                   |
| `prompt.ts`, `PromptDialog.svelte`, `PromptHost.svelte`, `ColourPicker.svelte`, `colourField.ts` | `promptLink`, `promptArgs`, `promptReady`, `initialValue`, `initialValues`, `choiceFill`, `followChoice`, `fieldFilled`, `startTicks`, `promptValues` and the `askPrompt` / `onPromptRequest` channel; the modal dialog for a link's `prompt` and the host that shows one request at a time (see Prompts under the view format); the colour picker of a `kind: "colour"` field and its code, name and swatch helpers |
| `linkResult.ts`                        | `showLinkResult` and `onLinkResult`: how the reply to a window's link reaches the main output (`OutputPanel` listens; `PoppedWindow` relays it); a copy of the pattern in `terminal/activity.ts`                                                                                                                                                                                                 |
| `ViewNodes.svelte`                     | The recursive dispatcher over `text`, `table`, `tabs` and `details` nodes (a `details` is a native `<details>` with `data-owns-focus`)                                                                                                                                                                                                                                                           |
| `ViewLines.svelte`, `ViewSpans.svelte` | Lines with alignment, and spans (plain text, a link button or a copy button, each with a countdown and a tooltip when the span has them); `plain` leaves out the buttons, for a `details` summary                                                                                                                                                                                                |
| `ViewCopy.svelte`, `copy.ts`           | A copy span's button (with the span's tooltip above its hint), its "Copied" live confirmation and the selected-text fallback box; `writeClipboard(text)`, which reports whether the Clipboard API wrote it                                                                                                                                                                                       |
| `ViewCountdown.svelte`                 | A span's countdown: the time left, ticking from the shared `clock`, then the span's text                                                                                                                                                                                                                                                                                                         |
| `ViewTable.svelte`                     | A table: column headers, optional header row, rows, footer, alignment and widths                                                                                                                                                                                                                                                                                                                 |
| `ViewTabs.svelte`                      | An in-content tab strip (`role="tablist"`; Left, Right, Home, End), keyed by tab id, following `selected` when it changes, with span labels                                                                                                                                                                                                                                                      |
| `tabReport.ts`                         | `TabReporter` (report and forget for one topic), the `setTabReportContext` / `getTabReportContext` pair that gives nested `ViewTabs` the window's reporter, and `ShownTab` (forgets the tab a strip leaves, then reports the new one; `clear` on unmount)                                                                                                                                         |
| `follow.ts`                            | `EndFollower` (pins a scroller to its end; `attach`, `update`, `reveal`), `atBottom` and the `setFollowContext` / `getFollowContext` pair a `ViewTabs` uses to open a tab at the end                                                                                                                                                                                                              |
| `testing/`                             | `ViewShell.svelte`, a `WindowShell` around a `ViewRenderer` for the tests                                                                                                                                                                                                                                                                                                                        |

- **Views.** A topic whose value is an object with `type: "view"` and `v: 1` (`isView`) is rendered
  by `ViewRenderer`, whatever the hints say; the hello does not carry the provider kind, because the
  view root describes itself. Any other value, including `v: 2`, goes to `HintedView` or `DataView`.
  `parseView` turns the value into typed nodes first and drops an unknown or malformed part with a
  `console.warn`, so the rest of the view still renders. A body of `text` (lines of spans with
  colour, bold, italic, underline and alignment) and `table` (column headers, an optional header
  row, rows, a footer, column alignment and `width` in characters) nodes, and `tabs`, is rendered; the
  view's `header` and `footer` lines sit above and below the body, outside the tab panels. Text is only
  interpolated, never `{@html}`, also in tab labels and column headers.
  - **Header rows.** A view root with `"header_rows": N` (a whole number of 1 or more with a
    `header`, core #1038; anything else is dropped silently) draws the header as a `.headerband`
    exactly N rows tall (`calc(var(--view-header-rows) * 1.3em)`), shown even when the header is
    empty, with wrapped text clamped to the rows. `ViewRenderer` sets `--view-header-rows` through
    an `{@attach}` (CSSOM, so a strict `style-src` allows it). The band's background mixes 8 percent of
    the window text colour into the window background, so it differs from the body in a dark and a
    light window; `contain: inline-size` keeps long header text from widening an auto-sized window.
  - **Centre.** A view root with `"center": true` (core #945; any other value is ignored) is drawn
    as one block centred horizontally and vertically in the window's content area: `ViewRenderer`
    wraps the header, body and footer in a `.center` box (`min-width` and `min-height`
    100 percent) and puts the body in a `.block` with auto margins, so the lines keep their columns
    relative to each other. Auto margins, not `justify-content`, so a block larger than the window
    grows the box and scrolls from its start edge; it is scrolled to its middle once when it first
    appears, and later updates do not move the scroll. Auto-size measures the block as usual. A view
    without the flag renders as before.
  - **Follow end.** A view root with `"follow_end": true` (core #1075; any other value is ignored)
    pins the window's scroller to the bottom, as the main output's log is. `ViewRenderer` wraps the
    content in a `.follow` box and `EndFollower` (`follow.ts`) scrolls that box's parent, the
    window body. The first render is at the bottom. After an update the scroller stays at the bottom
    when the reader was within 4 pixels of it and keeps its position when the reader scrolled up
    (a scroll event above the last known position unpins; reaching the bottom pins again); one
    follow-up scroll a frame later and a `ResizeObserver` catch content that lays out late or a
    window that resizes. A tab switch opens the new tab at the bottom: a click or a saved choice on
    the window's tab bar (`tabs.active`), and a click or a changed `selected` on an in-view
    `ViewTabs` strip. The flag is ignored when `center` is also set, and a view without it renders
    as before, with no `.follow` box.
  - **Tabs.** Tabs are keyed by `id` (core #1043); the label is display text only. A label is a string
    (one unstyled span) or a list of spans, kept as `spans` with the joined text in `label`; a tab
    whose label has no text, or whose `id` repeats an earlier one, is skipped with a warning. When
    the whole body is exactly one `tabs` node with unique labels, the tabs go to the window's tab bar
    through `tabs.declare`, so the choice is saved as `activeTab` (an id; a choice saved before ids
    existed holds the label text, which still matches); the declaration is cleared when the view goes
    away. Every other `tabs` node (nested, next to other nodes, repeated labels) gets its own
    in-content strip (`ViewTabs.svelte`), because the window bar is one level deep and flattening
    would lose "one shown at a time". Those choices are not saved. A label that changes keeps the
    selected tab. The node's optional `selected` (the id of one of its tabs, else dropped) is
    followed when its value changes, not on every render, so a click stands until the view asks for
    another tab. On first sight a saved choice that names a declared tab wins. In the window's tab
    bar a followed switch is saved through `ontab`. Both strips draw the label with its colours.
    Each strip also reports the tab it shows to the proxy (`tab_selected`, see the connection
    methods): on first render, on a click or key, when a changed `selected` moves it, and again on a
    re-render after the proxy lost the earlier report. The window's tab bar reports `tabs.active` only
    when it names one of the view's tabs, so the fallback to the first tab never overrides a saved
    choice. Nested strips report their tab id too; core cannot tell duplicated ids apart. Only view
    windows report (`DataWindow` passes a `TabReporter` for its topic to `ViewRenderer`); plugin
    windows have no view, and a popped-out window reports on its own socket.
  - **Details.** A `details` node (core #1020) is a native `<details>` and `<summary>`, collapsed unless
    `open` is exactly `true`; `open` is the initial state only, so the user's toggling is the client's own.
    Enter and Space toggle it and `data-owns-focus` keeps the keys off the command line (the same as a
    command's Help in the Plugin window). The summary line shows colours, bold, italic, underline and
    countdowns but no link or copy button: a button inside a `<summary>` is invalid nesting and would
    toggle the section. The body goes through `ViewNodes` again, so details nest, and tabs and tables
    work inside. A node without an object `summary` is skipped with one warning; a body that is not
    an array becomes empty. The marker is drawn by `summary::before` and hangs in a `--view-marker`
    margin left of the text, so a summary's text lines up with a plain line; a view with a details node
    (also in a tabs panel) reserves that margin with a `.gutter` padding (#161).
  - **Copy.** A span with `copy` (core #1020; a string of 1 to 4096 code points with no control
    character but `\n`, else dropped silently; a span with a `link` keeps the link) is a button with a
    dotted underline and a "Copy to clipboard" tooltip. A click writes the `copy` text, not the shown
    text, with `navigator.clipboard.writeText` and shows "Copied" for 1.5 seconds in an always-present
    `aria-live="polite"` span next to it. It calls nothing on the proxy, so it works in a view-only
    session. If the write fails (no Clipboard API, or refused), a read-only `<textarea>` with the text
    selected appears after the span, and Escape or leaving it removes the box.
  - **Tooltip.** A span with `tooltip` (core #1060; a string of 1 to 1024 code points with no control
    character but `\n`, else dropped silently) shows it as `title` on hover, whatever else the span
    has: a link, a copy or a countdown. A plain span, a table cell and a `details` summary get the
    `title` on the span; a link or copy button gets the tooltip and then its hint (`withTooltip`).
    It runs nothing.
  - **Submenus.** A menu item with `items` (core #1070, #171) is a submenu: it holds only a `label` and
    its `items`, which are plain menu items (one level; a submenu inside one is skipped with a
    `console.warn`, as is an empty submenu, and `command`, `args`, `hint` and `checked` on the submenu
    itself are ignored). `DataWindow` maps it to a group of the same leaf items, so a child with `checked`
    is a `menuitemcheckbox` and a click runs its command. The 32-item cap counts the children too. A
    submenu whose label is a built-in group is dropped like any such item.
  - **Prompts.** A link or a menu item with a command may carry `prompt` (core #1069, #172): 1 to 4
    fields (`name`, `label`, optional `placeholder` and `default`, `required` true unless `false`).
    `name` is at most 64 and the other texts at most 128 characters, all one line; names are unique and
    a required field never follows an optional one. `parsePrompt` (`view/model.ts`) checks that
    beyond the schema, and a link or item whose prompt is malformed is dropped (an item with a
    `console.warn`). A choice's unknown keys are ignored and not copied (#188), so a newer proxy may add one;
    a bad `value`, `label` or `fill` still drops the prompt. A submenu's own `prompt` is ignored; its children may carry one. Before the call,
    `promptLink` (`view/prompt.ts`) asks through `askPrompt`: `PromptHost` (mounted once in `App` and
    in `PoppedWindow`, so a popped-out window asks in its own tab) shows `PromptDialog`, a native
    modal `<dialog>` named by the link's label or the item's label (the command for a view link)
    and described by its command line, with one labelled text input per field (the placeholder, the
    default pre-filled, `aria-required` on a required one, an "(optional)" suffix on the others) and
    the first field focused. **OK** is disabled until every required field has text and no blank field
    sits before a filled one (a short note says so for the gap); Enter submits. Cancel, Close, Escape and
    a backdrop click run nothing and return the focus to the input line. The values are trimmed and appended, one element
    each, after the fixed args (`promptArgs`: a text `args` counts as one element, no `args` as none,
    trailing blanks are dropped), and the call runs once through the usual path. With no host mounted
    `askPrompt` warns and resolves null; a new request resolves a pending one to null.
    A field may carry `choices` (core #1073, #179): 1 to 64 `{value, label}` entries, each one line of
    1 to 128 characters, values unique, and `default` one of the values. `parsePrompt` checks that
    beyond the schema and drops the link or item when it fails. The field shows as a labelled
    `<select>` of the labels instead of a text input, with the same `aria-required` and "(optional)"
    suffix; an optional one has a blank first option. The value sent is the choice's `value`, trimmed
    like a typed one, and the gap rule is unchanged. Enter does not submit from a dropdown (the
    browser's own behaviour); press OK. `default_selected_tab` (needs `choices`) starts the dropdown
    on the choice whose value is the id of the tab the window shows, else on `default`, else on the
    first choice (required) or the blank option (optional); `initialValue` (`view/prompt.ts`) decides.
    The shown tab is the window's own tab (its tab bar), not a tabs node inside the body: `ViewRenderer`
    passes it to `promptLink` for span links, header and footer links, menu items and submenu children,
    docked or popped out, `PluginViewTab` passes its own tab id, and `OutputPanel` passes none.
    A choice may carry `fill` (one line, 0 to 128 characters, empty allowed) and a text field
    `default_from` (core #1077, #186), the name of an earlier `choices` field (not with `default` or
    `choices`). `parsePrompt` applies core's checks and drops the link or item when a `fill` is
    malformed or `default_from` names no earlier choices field. The text field starts on the picked
    choice's `fill`, else its `label` (`choiceFill`), including a pick made by `default_selected_tab`
    (`initialValues`), and follows each later pick (`followChoice`) until the user types in it:
    any `input` event marks it edited for the dialog's life, and it then ignores the dropdown. An
    optional dropdown on its blank option makes an unedited dependent empty, and several fields may
    name one source. An empty `fill` leaves a required dependent unfilled, so OK stays disabled.
    A field with `multiple: true` (core #1086, #202; needs `choices`) is a multi-select: a
    `<fieldset>` with a `<legend>` and one labelled checkbox per choice, plus **All** and **None**
    buttons that tick or untick every choice. `parsePrompt` applies core's checks and drops the link
    or item otherwise: it must be the last field, takes up to `MAX_PROMPT_MULTI_CHOICES` (256)
    choices, needs a list `default` of choice values or a `default_from`, and refuses
    `default_selected_tab`. With `default_from`, the source's choices carry a list `fill` (`fillTicks`)
    of the values to tick, and a text `fill` there is refused. The ticks start from the default or
    the picked choice's list fill (`startTicks`) and follow each later pick until the user changes a
    tick or presses All or None. `required` means at least one tick (`fieldFilled`); the gap rule is
    unchanged. OK appends the ticked values as separate args after the earlier values, in choice order
    (`promptValues`); nothing ticked appends nothing. The choice list scrolls inside the dialog, which
    is itself capped to the viewport. Enter on a checkbox submits; Enter on All or None only ticks.
    It works from menu items, submenu children and links, docked or popped out. A client that does
    not know `multiple` skips the whole link or item.
    A source choice may carry `options` (core #1098, #216): the choice values of the multiple field
    to list while that choice is picked. Absent lists the whole list; empty lists none and the box
    area shows "Nothing to choose for this pick." (a required field cannot then be submitted, so use
    `required: false`). `parsePrompt` refuses `options` where a list `fill` is not allowed (no multiple
    target, or a text target), with an entry that is not a choice value of the multiple field, or
    with a list `fill` entry missing from `options`. `listedChoices` gives one flag per choice and the
    dialog renders only the listed boxes, in `choices` order; All ticks only listed boxes. Changing
    the pick unticks the choices it hides (`listedTicks`) so a hidden tick never carries over, and
    `promptValues` sends only ticked, listed choices.
  - **Colour fields.** A field with `kind: "colour"` (core #1102, #220) is a colour picker: the value
    is one foreground `@` colour code, `@` and a letter of `krgybmcwDRGYBMCW` or `@x` and three digits
    `000` to `255` (`PROMPT_COLOUR_PATTERN`; `schema.test.ts` checks it against the schema). It needs a
    colour `default` or `default_from`; `parsePrompt` drops the field with `choices`, `multiple`,
    `default_selected_tab`, `required: false`, an unknown `kind`, or a default that is not a whole
    code, and drops a `default_from` whose source has a choice without a colour code `fill` (a list
    `fill` or none counts as missing). `ColourPicker` shows a fieldset named by the label with a
    preview (name and code) and two native radio groups: the 16 basic colours (named like "Bright
    red (@R)") and a 16-column grid of all 256 (named like "Colour 196 (@x196)"). A radio is checked
    only when it equals the value exactly, so `@r` and `@x001` stay distinct. Left and Right move one
    swatch as radios do; ArrowUp and ArrowDown in the grid move 16 and Home and End go to the ends,
    each picking the colour it lands on. A pick marks the field edited, so a `default_from` field
    stops following its source. A client without `kind` shows a text box with the code.
  - **Countdowns.** A span with `countdown` (epoch seconds, finite, 0 to 253402300799) and an optional
    `format` (`auto`, `mm:ss`, `h:mm:ss`) shows the time left in place of its text, and its text once
    the end has come; a link span stays a button. An invalid `countdown`, or a `format` without one,
    is dropped without a warning, so the text shows. All countdowns share the one `clock` timer, which
    runs only while an unexpired countdown is mounted. The text is not an `aria-live` region.
  - **Title.** The window title is `hints.title`, else the view's `title`, else the topic.
  - **Links.** A span with a `link` is a `<button type="button">`; a click runs
    `source.call(command, args)` (the connection's `call`, so session permissions apply) once. The
    result shows in the main output's "Link result" line (`showLinkResult`, see Output links above),
    not in the window: the reply lines on success; on a `CallError` its reply lines, else its
    message (for a view-only session, the proxy's own refusal text). Without a `call` it says "Links
    need a connection." Afterwards the focus returns to the input. The window has no status line and
    no × button; the result clears the way a main-output link's does.
  - **Badge.** A view's optional `badge` is a list of spans with `text`, `fg`, `bg` and `bold` only,
    shown in the window's title bar between the title and the buttons (`.badge` in `WindowShell`;
    the bar keeps its height, the title keeps its ellipsis and auto-size measures the badge too).
    `parseView` drops a span that is not an object or whose `text` is not a string or holds a newline
    (each with a `console.warn`), and leaves `badge` unset when no span survives, so a missing, empty
    or all-invalid badge shows nothing, and a later snapshot without one removes it. The badge text
    (`badgeText`) is added to the window's region name only, as "<title>, <badge>"; the title
    bar's group, Menu, Shade and Close labels keep the title alone. Each span with a colour is a
    small chip (inline `background` and `color`, no classes): the fill is `bg` when set, else `fg`;
    the text is black or white, whichever has at least 4.5:1 contrast (WCAG) against the fill, or
    `fg` itself when both are set and `fg` has 4.5:1 against `bg`. A span with neither colour is
    plain text in the title colour; bold applies to all. `contrast.ts` holds the rule.
  - **Menu.** A view's optional `menu` (at most 32 items of `label`, optional `command` and `args`,
    and `checked`) is not drawn in the body: `DataWindow` puts the items in the window's menu (see
    Per-window menu). `parseView` keeps an item with a one-line label and either a command or no
    command at all, keeps `checked` only when it is a boolean, skips the rest (including an item with
    `args` but no `command`) with a `console.warn`, and keeps the first 32. An item without a
    command is display-only: it shows in the menu as disabled (`aria-disabled`), as a
    `menuitemcheckbox` with `aria-checked` when it has `checked`, stays reachable with the arrow
    keys, and does nothing when chosen. An empty list means no items; a new view replaces the items.
- **Provider hints.** The owner of a topic's data can send hints in the hello (core passes them on
  unread; the client names no topic or field). `title` is the window title, the **Window** menu label,
  the region's `aria-label` and the close button's label. With `fields`, `HintedView` shows those
  fields in that order with those labels (a record as a list, an array of records as a table) and
  hides the rest; listed fields a record lacks are skipped. Without `fields` the data's own keys are
  the labels. A `countdown` field holding a finite number (epoch seconds) shows the time left; a
  one-second timer runs only while some end time is in the future and is cleared at zero, on new
  data and on teardown, and there is no `aria-live`. `empty` shows for `null`, `undefined`, `[]` and
  `{}`. A topic without hints, or with only `title` or `open_on_change`, renders as before.
- **Open on change.** For a topic with `open_on_change: true` the app `watch`es the topic, open or
  closed, while Auto is on. A non-empty update opens the window at its saved rect (else the next
  default one) without calling `focusInput()`, so typing is not interrupted. An empty update (`isEmpty`)
  hides it: the saved state becomes closed, the watch stays, and the next non-empty update opens it
  again. An empty snapshot hides it too, which closes a window restored as open whose data is gone,
  unless the user opened it by hand (or turned Auto on) since the last change: that window is held open
  until the next update, close or hide. A topic with Auto off, or without `open_on_change`, is neither
  opened nor hidden.
- **Open on first view.** A topic with `open_on_first_view: true` (core #1101, #219) is watched while
  its window has no stored state (`windows[topic] === undefined` after the restore; a saved layout
  record, even a closed one or one with Auto off, counts as state). The first non-empty snapshot or
  update opens the window through the same auto-open path, which saves its state, so the watch ends
  and the window never opens on its own again, even after the user closes it. Empty data does
  nothing: it hides nothing and saves nothing. When a hint sets both `open_on_first_view` and
  `open_on_change` (core refuses that pair), both are parsed and `open_on_change` wins.
- **Hiding and focus.** Hiding never takes the focus: the app checks whether the focus is inside the
  window (`[data-window=<topic>]`) and only then returns it to the input after the window is gone;
  otherwise the focus stays where it was.
- **Per-window menu.** Every window's title bar has a **M ▾** button (tooltip "Menu", `aria-label`
  "M: Menu for <title>", which starts with the visible "M" so axe label-content-name-mismatch passes; list aligned to its right edge) built from `Menu.svelte` with its `name`,
  `title` (the tooltip) and `align` props. `windowMenu` (`windows/menu.ts`) builds the list: the view's
  own `menu` items first (the `trailing` prop of `WindowShell`), then three groups. **Layer** holds
  **Send to front** and **Send to back** (plain items, only when the owner passes `onraise` and
  `onlower`; see Layering). **Auto** holds the checkable **Auto open/hide** (`menuitemcheckbox`, only
  for a topic with `open_on_change`, through the shell's `onautoopen`; the choice is `autoOpen` in the
  topic's storage record, which `loadWindow` ignores when it is not a boolean) and the checkable
  **Auto size** (checked when on; see Auto-size; only when the owner passes `onautowidth`).
  **Appearance** holds **Font** (only with `onfont`; see Per-window font), **Color** (only with
  `oncolors`; see Per-window colours) and **Transparency** (only with `ontransparency`). **Copy
  text** is the last entry, after Appearance: it copies the current tab's visible text as plain text
  (`windowText` in `windows/copyText.ts`: lines, blank lines and tabs kept, colours dropped, a table
  row one line with its cells tab-separated, a closed `details` only its summary; the tab bar,
  live regions and form controls skipped), shows **Copied** in the title bar for 1.5 seconds, and
  when the clipboard is missing or refuses shows the text selected in a read-only box labelled
  "Text to copy" that Escape or a blur removes (the way a view's copy span does). An entry
  shows only when its handler is given, and a group with no entry is left out, so a window with
  nothing to offer has an empty menu. Shade is not in the menu; the title-bar button shades.
  Labels are the menu's keys, so a view item whose label is already one of the built-in groups
  (Layer, Auto or Appearance) is dropped with a `console.warn` (`prependUnique` in `menu/items.ts`):
  the built-in group wins. An item with `checked` is a `menuitemcheckbox` showing the view's state; a click
  runs its `command` and `args` through `ViewRenderer.runLink`, so it shares the link call path, the
  reply in the main output, a view-only session's refusal text and the focus return. An item without a `command`
  is disabled and runs nothing. Picking an item returns the focus to the input once the menu has closed; Escape returns it
  to the button. Each handler in the shell is wrapped to return the focus after the change.
- **Shading.** A **Shade** button between **Menu** and **Close** (`aria-label` "Shade <title>", "Restore
  <title>" when shaded; `aria-expanded`, not `aria-pressed`) folds the window to its
  title bar. A shaded window gets the `shaded` class, which hides the tab bar, the body and the resize
  corner (the content stays mounted, so the subscription and the data go on), and `applyRect` removes
  its `height` property, so the saved `rect` keeps the full height for **Restore**. While shaded,
  the arrows still move the window and Shift with Left or Right still changes its width; Shift with
  Up or Down does nothing. Shading is saved as `shaded` and survives close, hide and reopen.
- **Auto-size.** With **Auto size** (in the **Auto** group) on, the window's width and height follow its content. `measureWidth`
  reads the body's vertical scrollbar and the section's border, sets `width: max-content` on the
  body, takes the ceiling of its bounding width, removes the property again (in a `finally`) and
  returns the sum, plus 1 px of slack when `window.devicePixelRatio` is not an integer (layout snaps to device pixels, so the ceiling alone can lay out a fraction narrower than the content, wrapping every `pre-wrap` line and leaving a scrollbar that never re-fits). `measureTitleWidth` does the same for the `.title` bar (its max-content width plus the section's border), so a title is never cut and the buttons never wrap; the window uses the larger of the two widths. `fitWidth` clamps it to 160 px and the viewport, moving `x` left near the right
  edge. The window applies that width, then `measureHeight` takes the body's height at that width
  (rows may wrap) and adds the chrome (the section's height less the body's: titlebar, tabs,
  border). It sets `flex: none` on the body so it takes its content height, and removes it again in
  a `finally`; `scrollHeight` is not used because it cannot shrink. `offsetHeight` rounds, so the chrome is also taken from the fractional bounding rects and the larger result wins (a body short by a sub-pixel gets a scrollbar that `scrollHeight` hides). `fitHeight` clamps the result to
  80 px and the viewport, moving `y` up near the bottom edge, and the window saves the new rect
  through `onmove`. It measures when auto-size, shaded, the
  font, the title or the window changes, when the body's DOM changes (a `MutationObserver` on the body, only
  while on; it also watches the `open` attribute, so opening or closing a `details` row re-fits, as `toggle` does not bubble), and when the browser window is resized. It does not measure while shaded. A manual
  resize of the width or the height (the corner, or Shift with any arrow) turns it off through
  `onautowidth(false)`, after the new rect is saved; Shift with Up or Down on a shaded window does not.
- **Per-window font.** **Appearance** has a **Font** entry, a group (`aria-haspopup="menu"`)
  with two submenus. **Type** lists **Default**, **Monospace**, **Courier New**, **Consolas**,
  **DejaVu Sans Mono** and **Sans-serif** (checkable `menuitemcheckbox` entries; the current family is
  checked). **Size** lists **Larger** and **Smaller** (10% steps, 50% to 200%, 100% when unset) and
  **Default**. Items that do not apply are left out: Larger at 200%, Smaller at 50%, Size **Default**
  when no size is set. Each **Default** clears only its own half: Type's clears the family, Size's the
  size. **Default** means "use the global value" (see Appearance dialog); **Larger** and **Smaller**
  step from the window's effective size, so a window inheriting a global 120% goes to 130%. The group appears only when `WindowShell` gets `onfont`. A choice calls `onfont` with the
  changed part, and the focus returns to the input. The font applies to the window's `.body` only, not
  its title bar or menu. Type **Default** keeps `--font-content`; **Sans-serif** is
  `var(--font-interface)`.
- **Per-window colours.** **Appearance > Color** lists the parts of the window: **Background**,
  **Text**, **Border**, **Title bar**, **Title buttons**, **Tabs**, **Links**, **Table header** and
  **Cell borders**. Each is a group labelled "<Part> – Currently: <#rrggbb or Default>" holding
  **Choose...** and, when a colour is set, **Default**. After the parts, behind a separator
  (`separatorBefore`), come **Make these the global defaults** (only with `onglobalcolors`) and
  **Reset all colours**. **Choose...** opens the browser's colour picker: each window renders one
  `<input type="color">` in its title bar's buttons, visually hidden (`opacity: 0`, 1 px, not
  `display: none`, so the picker opens beside the menu button), and **Choose...** records the part, sets
  the input to the part's colour and calls `showPicker()` (falling back to `click()`). It must run in
  the same turn as the click, with no `await` first, or the browser refuses to open the picker. The
  input's `change` event calls `oncolors({ <part>: "#rrggbb" })` and returns the focus to the input
  line; **Default** calls `oncolors({ <part>: undefined })` and **Reset all colours** calls
  `oncolors(null)`. **Make these the global defaults** makes this window's effective colours (the
  global ones with its own on top) the global colours, saved under
  `bastproxy-webclient.appearance`, and clears the colour overrides of every window the store
  knows, open or closed, through `windowStore.patchAll`, this window's included, so each shows the
  new global colours. **Reset all colours** clears this window only, which then shows the global
  colours. A part with no own colour shows the global one; the window's menu labels
  ("Currently: Default") and **Choose...** start from it.
  `applyColors(section, colors, transparency)` paints them as `--window-*` custom properties
  (`--window-bg`, `--window-text`, `--window-border`, `--window-title-bg`, `--window-title-text`,
  `--window-buttons`, `--window-tabs-bg`, `--window-tabs-text`, `--window-link`, `--window-th-bg`,
  `--window-th-text`, `--window-cell-border`). The component styles read them with today's colours as
  fallbacks (`var(--window-bg, #1a1a1a)`), and custom properties inherit, so `ViewTable`, `ViewTabs`,
  `ViewSpans`, `HintedView` and `DataView` pick them up inside a window and keep their colours
  outside one. **Title bar**, **Tabs** and **Table header** each take one colour, used as the
  background, and the text colour is `pickText(colour)` from `view/contrast.ts` (black or white,
  whichever contrasts more), so one choice stays readable. A window offers a part only when it draws
  it: Background, Text, Border, Title bar and Title buttons always; **Tabs** with window tabs or a
  `[role="tablist"]` in the body, **Links** with a `.link`, **Table header** and **Cell borders** with a
  `table`. `drawnParts` recomputes this from a `MutationObserver` on the body that is always on (the
  auto-size observer is separate). A colour saved for a part that is not drawn is kept, just not listed.
  Colours are saved as `colors` (an object from part id to `#rrggbb`) on the window's record;
  `parseColors` keeps only the fixed part ids with a `#rrggbb` value (lower-cased), drops the rest and
  stores an empty object as absent, in the window record and in a layout alike (`parseWindowRecord`).
- **Transparency.** **Appearance > Transparency** is **Default** (the global value), **Opaque**,
  **10%**, **25%**, **50%** and **75%** (`menuitemcheckbox`, the current one checked). **Opaque**
  stores `0`, so a window can opt out of a global transparency; `applyColors` treats `0` as
  opaque. It fades the background only: the window's
  `--window-bg` becomes `rgba(<Background colour, or #1a1a1a>, 1 - t)` (so a Background colour fades
  from itself), and the tab bar fades the same way when it has no colour of its own. The text, the title
  bar and the borders stay solid. It is saved as `transparency` (0, 10, 25, 50 or 75; anything else is
  dropped) and travels in layouts with the window. The global default holds 10, 25, 50 or 75, or
  nothing for opaque; a stored 0 there is dropped.
- **Appearance dialog.** One modal holds the global defaults and the per-window values (`AppearanceDialog.svelte`).
  It opens from **View > Appearance...** (on **Global**) and from a window's **Appearance >
  Customize...** (on that window; the last entry of the group, with no separator). The **Scope**
  select, focused on open, lists **Global**, **Main output**, then the open windows in topic order,
  named by their title (ids `global`, `output`, `window:<topic>`). Global edits the font type and
  size, every colour part and the transparency. **Main output** edits only the font, the same
  `outputFont` as **View > Font**, saved under `bastproxy-webclient.output-font`, and does not
  inherit Global. A window shows only the colour parts it draws, a **Use global** option on the
  font type, size and transparency and a **Use global** checkbox per part: unchecking it stores
  the colour now shown as the window's own, and a pick clears it. A part with no own colour shows
  the global one, marked "(global)" (or "(default)" when Global sets none). Global parts have a
  **Reset <Part>** button, disabled while unset. A window with no own value shows the global one
  (`effectiveAppearance`); the window menu's own items still edit only its own values.
  The global defaults are saved as JSON under `bastproxy-webclient.appearance` (`appearance.ts`,
  outside the `bastproxy-webclient.window.` prefix, so `hasSavedWindows` ignores it; validated field
  by field, an empty value removes the key) and travel in a layout (see Layouts).
  Every edit applies at once, to the real state and to storage (a live preview): `App` takes a
  snapshot of every scope's appearance when the dialog opens: the global defaults, the output font
  and every window the store holds, closed ones too. **OK** keeps the changes;
  **Cancel**, the × button, **Escape** and a click on the backdrop restore the snapshot. The
  bottom button clears the current scope: **Use global for this window** in a window scope
  (its four fields), **Reset** in Global and Main output (the scope's own fields, two for Main
  output). In **Global** only, **Clear all window overrides** asks for confirmation in an inline
  `role="alertdialog"` row inside the dialog (focus moves to **Keep overrides**; **Escape** or
  **Keep overrides** dismisses just the confirmation and returns the focus to the button). **Clear
  overrides** calls `onclear`: `App` runs `windowStore.patchAll` with the four fields `undefined`
  (so closed stored windows lose theirs too) and resets the output font to its defaults, leaving the
  global defaults alone; **Cancel** afterwards restores everything from the snapshot. The dialog is a native
  `<dialog>` shown with `showModal()`, so the page behind it is inert and **Escape** closes it; on
  close the focus goes to the command line, or to the View button in a view-only session (which has
  no input). Tests: `appearance.test.ts`, `AppearanceDialog.test.ts` and the "App appearance dialog"
  cases in `App.test.ts`; `e2e/windows.spec.ts`, `e2e/fonts.spec.ts` and `e2e/a11y.spec.ts` drive it.
- **Window menu and Options.** **Window > Windows > <title> > Options** shows the same item objects as
  that window's own M menu, so choosing one has the same effect, including the focus return and a view
  item's call through `ViewRenderer.runLink`. `WindowShell` reports its finished list through `onmenu`
  (and `null` when it goes); `App` keeps the lists by topic. **Options** is disabled while the window is
  closed, since a closed window has no shell, subscription or view to build the menu from.
- **Layering.** Each window has an optional `layer`, a positive integer saved with the rest of its
  record; a higher layer is in front. `windowStore.raise(topic)` and `lower(topic)` rank every known
  topic 1 to N (a window with no layer ranks 0, so lowest), put the topic last or first, and save
  only the topics whose layer changed; they do nothing when the topic is already the sole top or
  bottom. **Send to front** and **Send to back** (the **Layer** group) call the same raise and lower. Opening a window from the Window menu raises it; a window opened by an update is raised
  only when it has no saved layer. A press (a capturing `pointerdown`, which does not stop the drag
  or move the focus) or a focus inside a window raises it. The windows sit in one `.windows`
  wrapper (fixed, `z-index: 5`, `pointer-events: none`, rendered only while a window is open), so
  any number of layers stays above the output panel and below the menu bar popups and the dialog;
  each `.window` gets its layer as an inline `z-index`, set through the CSSOM.
- **Pop out.** **Pop out** is the last entry of the **Layer** group (`windowMenu`'s `popOut`; in a
  popped page the group holds **Return to main page** instead, `popIn`). `DataWindow` and
  `PluginWindow` pass `onpopout` and `filled` to `WindowShell`; `filled` makes the window fill
  the page with no rect, resize, move or shade. The main page stores `poppedOut` with the window's
  record and hides the window while its tab answers; see Pop-out windows below.
- **Tabs.** Content calls `tabs.declare([{id, label, spans?}])` on the `WindowTabs` its snippet receives, from an
  `$effect` whenever its list changes, and renders the section whose id is `tabs.active` (the contract is
  documented in `tabs.ts`). The shell shows a tab bar (`role="tablist"`, buttons with `role="tab"`
  and `aria-selected`, one tab stop with Left, Right, Home and End moving between them) under the title
  bar only when more than one name is declared, and then gives the body `role="tabpanel"` labelled by
  the active tab. A click or key calls `ontab(id)`; the choice is saved as `activeTab`, and a saved
  choice that names no declared tab (by id, or by label for one saved before ids) falls back to the
  first tab (`pickTab`). `tabs.follow(id, first)` switches and saves as a click does; an undeclared
  id is ignored, and with `first` a saved choice that names a declared tab stands. A press on the tab bar
  does not start a drag. A view that is one `tabs` node declares its labels (see Views). When an
  update removes the tab the window shows, the window shows the tab that took its place
  (`neighbourTab`: the first surviving tab after the removed one's old position, else the new last
  tab), saves it and reports it; a `selected` that changes in the same update wins, and a nested
  strip follows the same rule. A saved choice that names no tab at all still falls back to the first.
- **Persistence.** Each topic's `{open, x, y, width, height}` (and `autoOpen`, `shaded`, `autoWidth`, `activeTab`,
  `fontFamily`, `fontSize`, `layer`, `colors`, `transparency` and `poppedOut` once set; `autoWidth` (the name is kept so saved windows keep the setting) is a boolean, absent when off, and dropped when it is not one) is kept under `bastproxy-webclient.window.<topic>`, validated field by field; an optional
  field of the wrong type is dropped and the rest of the record is kept, so records saved before
  those fields existed still load. `fontFamily` is an id from the fixed list, never CSS, and `fontSize` an integer percentage from 50 to 200; an unknown id or an out-of-range size is dropped. `layer` is a safe integer of at least 1; anything else is dropped. `poppedOut` is kept only when it is true and `open` is true. `colors` and `transparency` are validated as described under Per-window colours and Transparency. `windowStore.ts` does the loading and saving. After a `hello` the windows saved as
  open come back for the topics the proxy announces, in the `hello` or a later `topics` message; a stored topic it does not announce stays closed. A topic the proxy stops announcing closes its window but leaves the stored record untouched, so the window comes back at the same place when the topic is listed again.
  Blocked or full storage only means nothing is remembered.
- **CSP.** The geometry is written with `element.style.setProperty` in `applyRect`, the font in `applyFont` (on `.body`, as `font-family` and `font-size: NN%`), the colours in `applyColors` (`--window-*` custom properties on the section), the layer as `element.style.zIndex` in `WindowShell`, the temporary `width: max-content` and `flex: none` of auto-size in `measureWidth`, `measureTitleWidth` and `measureHeight`, and a view
  column's width in `applyWidth` (an `{@attach}` on `<col>`, as `NNch`), the only places that write
  styles; view colours reuse the `colours.css` classes and alignment uses classes. The CSSOM is not blocked by a `style-src` without `'unsafe-inline'`, unlike a `style=`
  attribute or a Svelte `style:` directive. The e2e tests run under the preview's CSP and fail on a
  console error.
- **Focus.** A window is `data-owns-focus`. Pressing the title bar or corner calls `preventDefault()` and
  captures the pointer; releasing saves the rect and calls `focusInput()`. The title bar is focusable:
  arrows move 10 px, Shift and arrows resize, Escape calls `focusInput()`. The menu toggle, the shade
  button and the close button call `focusInput()` after `tick()`. `focus.ts` is unchanged.
- **Layout.** `position: fixed` and `z-index: 5`, below the menu popup (10). A rect is re-clamped when
  the browser window resizes. There is no bring-to-front.

### Pop-out windows

Every window's menu has **Pop out** in its **Layer** group, for data windows and plugin windows
alike. It opens the window on its own in a new browser tab at `<client directory>?window=<topic>`
(or `?plugin=<id>`) and hides it in the main page. No core change is needed: the tab shares the login
cookie, opens its own socket and shows only that window, filling the page.

| File                             | Holds                                                                                                                            |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `lib/popout/target.ts`           | `PopoutTarget`, `parsePopoutTarget`, `popoutQuery`, `popoutUrl` and `targetKey`                                                  |
| `lib/popout/channel.ts`          | The channel name, `PopoutMessage`, `parsePopoutMessage` and `openPopoutChannel` (null without `BroadcastChannel`)                |
| `lib/popout/liveness.ts`         | `createLiveness`: which popped pages still answer, as pure bookkeeping, and the timeout constants                                |
| `lib/popout/PoppedWindow.svelte` | The page `main.ts` mounts when the URL has a target: one `filled` window, a status bar and the login-expired dialog; never `App` |

**The page.** `parsePopoutTarget` accepts exactly one of `window` (a topic) or `plugin` (a plugin
id), non-empty, at most 256 printable ASCII characters. `main.ts` mounts `PoppedWindow` for a valid
target and `App` otherwise (`App` gets the channel as its `popout` prop; without it, or without
`BroadcastChannel`, there is no **Pop out** item and nothing is hidden). The popped page has no
output panel, input line, menu bar, layout probe, plugin menu or auto-open watch. It sets
`document.title` from the window's title (`DataWindow` reports it through `ontitle`) and renders a
hidden `<h1>`. A `filled` `WindowShell` has no place of its own: no inline rect, no resize, move,
corner or shade, and its close button and **Layer > Return to main page** bring the window back.
`loginUrl(location, query)` keeps the window's query in `next`, so logging in again from the
login-expired dialog lands on the same window. If the session is already gone when the popped URL
loads, core's `_client` redirect builds `next` from the path only and drops the query, so the user
lands on the main page; no core change is required.

**Protocol.** The main page and the popped pages talk on a `BroadcastChannel` named
`bastproxy-webclient.popout`. Every message is `{v:1, type, kind:"topic"|"plugin", id}` except `ping`
(and `result`, which adds the reply `lines`), and every received message goes through `parsePopoutMessage`, because any same-origin page can post
on the channel.

| From   | To     | Message  | Meaning                                                                           |
| :----- | :----- | :------- | :-------------------------------------------------------------------------------- |
| popped | main   | `alive`  | Sent at start and on each `ping`.                                                 |
| popped | main   | `bye`    | Sent on `pagehide`.                                                               |
| popped | main   | `return` | The user asked to bring the window back.                                          |
| popped | main   | `patch`  | A change of `fontFamily`, `fontSize`, `colors`, `transparency`, `activeTab` or `mapZoom`. |
| popped | main   | `result` | The reply lines to a link or menu item in the popped window, for the main output. |
| main   | popped | `ping`   | Asks every popped page to answer with `alive`.                                    |
| main   | popped | `close`  | The window is back in the main page; the page closes its connection and its tab.  |

**Why a ping, not a heartbeat, and not storage events.** A background tab has its timers throttled
(Chrome's intensive throttling can slow them to one per minute), so a heartbeat from the popped
page would look like a crash. Message events are not throttled, so the main page pings and the
popped page answers; if the main page's own timer is throttled, detection is only slower, never
wrong. A `storage` event fires only when a key is written, so it would put liveness data into the
`localStorage` the main page owns, and it cannot carry a request and its reply cleanly;
`BroadcastChannel` carries real messages and persists nothing.

**Liveness.** The main page sends `ping` every `PING_EVERY_MS` (2000) while anything is popped out,
also at mount and whenever the popped set changes. `createLiveness` tracks the keys (`topic:<id>`
or `plugin:<id>`) waiting for an answer: `LOAD_TIMEOUT_MS` (20000) after `window.open`,
`PING_TIMEOUT_MS` (5000) after a ping or when the page loads with the flag already saved, and
`BYE_GRACE_MS` (2000) after `bye`, so a reloaded popped page can answer again. A lost key (tab
crashed, or closed without `bye`) brings the window back: the topic's `poppedOut` is cleared and
saved, a plugin's window opens through `openPlugin`. Any change that takes a key out of the popped
set (bring-back from the menu, a timeout, a `return`, a layout) posts `close` for it, so a frozen
tab closes itself when it resumes. `alive` for a key the main page does not have as popped is
answered `close` when the main page shows that window, and otherwise adopted (a topic is restored
and flagged, a plugin is added to the in-memory set); adopting keeps plugin pop-outs after a
reload of the main page. Two main tabs on one origin both react to the channel: a known limitation.

**State.** A topic window is popped out when its stored `open` and `poppedOut` are both true;
`poppedOut` is kept only when true and `open` is true, in `WindowRecord`, `WindowState`, the
snapshot and layouts. Plugin windows are not saved, so the set of popped plugins lives in memory.
`openTopics` and `autoTopics` leave out popped topics, so a popped topic is neither drawn nor
watched in the main page. On a reload a flagged window stays hidden until the popped page answers
(stays popped) or `PING_TIMEOUT_MS` passes (comes back, flag cleared and saved). Loading a layout
that marks windows popped out does not open tabs, because a browser blocks `window.open` after
an `await`; those windows come back after the timeout unless their tab is open.

**The main page owns every `localStorage` write.** The popped page reads `loadWindow` and
`loadAppearance` once and again on a `storage` event, keeps its own changes in memory and sends them
as `patch`. The main page merges each patch into `toRecord(existing)`, checks it with
`parseWindowRecord` and applies only the keys named in the patch that pass; a value that does not
parse is ignored and `undefined` clears. Plugin windows are not saved, so their patches are
ignored.

**Menus.** The Window > Windows list shows a popped topic as one action, `<title> (popped out)`,
that brings it back instead of the Enable and Options groups; the Plugins menu labels a popped plugin
`<name> (popped out)` and choosing it brings it back (`pluginMenuItems(state, open, popped,
bringBack)`).

**Popup blockers.** `window.open(url, "_blank")` is called without `noopener`, because with it the
call always returns null and a block could not be seen. A null result shows the error notice "The
browser blocked the new tab. Allow pop-ups for this page to pop out windows." and the window is not
marked popped.

**Requests.** The popped page uses the same `connection.call`, `request` and `send` on its own
socket; a view-only session is refused by the proxy as in the main page.

Tests: `target.test.ts`, `channel.test.ts`, `liveness.test.ts`, `PoppedWindow.test.ts`, the
`filled` and Pop out cases in `WindowShell.test.ts`, `DataWindow.test.ts` and `PluginWindow.test.ts`,
`menu.test.ts` (both), `session.test.ts`, `main.test.ts` and the "App pop out" cases in `App.test.ts`.
`e2e/popout.spec.ts` and `e2e-integration/popout.spec.ts` drive it in a real browser.

## Layouts

The Window menu has a **Layouts** entry (next to **Windows**) that saves the windows under a name on the proxy and loads
them back, so a layout follows the user to every browser. The proxy side is core's `plugins.web.layouts`
plugin, which stores the layouts and does not read them
([core docs](https://github.com/endavis/bastproxy/blob/main/docs/web/layouts.md)); this section is the
client.

| File                              | Holds                                                                                                                                                                                                             |
| :-------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/layouts/layouts.ts`          | The payload (`encodeLayout`, `decodeLayout`), one function per request (`listLayouts`, `loadLayout`, `saveLayout`, `renameLayout`, `deleteLayout`, `setDefaultLayout`), `probeLayoutAccess` and `layoutErrorText` |
| `lib/layouts/menu.ts`             | `layoutMenuItems(state, actions)`: the Layouts entry as menu items                                                                                                                                                |
| `lib/layouts/LayoutDialog.svelte` | The modal dialog for Save, Rename and Delete                                                                                                                                                                      |

**Payload.** A layout is `{"version":1,"windows":{"<topic>":WindowRecord}}`, plus an optional `"appearance"` key (the global defaults: font type and size, colours, transparency) written only when
they are not empty. The windows are the same record
`localStorage` holds for each window (open, rect, shade, auto width, tab, font, layer, colours, transparency, popped out, and the window-action options `locked`, `titlebar`, `tabline`, `resizable`, `headerShade`, `maxLines` and `maxTabs`, and the map zoom `mapZoom`), validated by
`parseWindowRecord`. A record that cannot be used is left out when a layout loads; a payload of another
version or shape is refused with a notice. The proxy limits a layout to 32768 bytes and 50 layouts, and a
name to 64 characters. A layout holds only windows of topics the user opened or moved, since only those
have a record. The Main output font is not in a layout.

**Menu.** Layouts holds **Load**, **Save as...**, **Rename**, **Delete** and **Set as default**, and
**Clear default** while a default is set. Load, Rename, Delete and Set as default open a submenu of layout
names (the default is checked under Set as default). Menu labels are unique keys, so the submenus list
only names. A group with no layouts is disabled. The list is fetched after the probe and again each time
the Window menu opens (`Menu` has an `onopen` prop for this); a failed fetch keeps the last list. Save as,
Rename and Delete use `LayoutDialog`: Delete asks for confirmation, a refusal shows in the dialog as a
`role="alert"` and keeps it open, and saving over a name that exists says it replaces that layout. Other
results show in a short-lived notice (`role="status"`, or `role="alert"` for an error).

**Access and the probe.** Whether the session may change layouts comes from `hello.view_only`, which is
`ConnectionState.viewOnly`. Whether the proxy has the layouts plugin comes from a read-only request:
after each hello the client sends `web.layouts.list`. `unknown_request` means the plugin is not loaded and
a timeout or closed connection counts as missing; any other answer means it is present. The client never
sends a write request to find out. The Layouts entry stays hidden until that answers, and stays hidden
when the plugin is missing, on timeout and while disconnected. A view-only session gets **Load** only.
A `view_only` refusal of a later write also switches the session to view-only access.

**Loading.** `windowStore.apply` sets every window in the layout, closes (keeping its rect) the open
windows that are not in it, saves each change to `localStorage` and clears the "held open" marks of
windows opened by hand. Loading therefore replaces what the browser has stored. It also replaces the
global defaults with the layout's `appearance`; a layout without the key clears them. A payload that
cannot be read changes nothing. A record with `poppedOut` set does not open a tab (a browser blocks
`window.open` after an `await`): the window stays hidden until a popped page answers and comes back
after the timeout otherwise, and a window the layout clears the flag of posts `close` to its page (see
Pop-out windows).

**Startup default.** When the page opens with no `bastproxy-webclient.window.*` key (or with storage the
browser refuses), the first probe that finds the plugin is followed by `web.layouts.load` with no name,
which returns the default layout. It is applied when there is one and tried once per page load, so a
reconnect never reloads it.

Tests: `layouts.test.ts`, `menu.test.ts`, `LayoutDialog.test.ts`, the `request` cases in
`connection.test.ts` and `types.test.ts`, and the "App layouts" cases in `App.test.ts`.
`e2e/layouts.spec.ts` drives a mocked proxy (`layoutProxy` in `e2e/socket.ts`, which stores layouts
the way the plugin does): save then load, loading closes other windows, rename, default and delete, an
error in the dialog, the startup default and when it is skipped, view-only and a missing plugin, a saved layout restoring a window's colours and transparency, and a layout's global appearance recolouring windows and a layout without one clearing it.
`e2e/popout.spec.ts` drives two pages of one context on a mocked proxy (`context.routeWebSocket`): the popped tab shows the window alone while the main page hides it and marks the menu, a live update reaches the tab, a link click sends its `call` on the tab's own socket, a click on a tab sends `tab_selected` on the tab's own socket, closing the tab brings the window back, a reload of the main page does not show it twice, bringing it back from the menu or the tab's Return button closes the tab, and a blocked `window.open` shows the alert.
`e2e/map-actions.spec.ts` drives the Map window against a mocked proxy: a click sends `goto` and the focus returns to the input line, Ctrl+click sends `stop`, a drag sends nothing, the right-click menu walks, shows the details and edits the note, the keyboard moves the cursor and opens the menu, a view-only session gets the bare map, an old proxy and a failure show their messages as text, and a popped-out Map window uses its own socket; the edit entries are covered too: deleting a room with Cancel and then a confirm, a plugin action's form, deleting an exit, an older proxy that shows no edit entries and no error, a view-only session that sends no `actions` request, and a popped-out tab; none of them may raise a page or CSP error. `e2e/map-view.spec.ts` drives the zoom and the move of the Map window: the wheel, the drag (which sends nothing), a click after a zoom hitting the right room, a reload keeping the zoom but not the move, reduced motion, a view-only session and a popped-out tab. `e2e/map-run.spec.ts` drives the run topic on a mocked proxy: an update that brings a moved map back (docked, view-only and popped out), an accepted click with the run it reports, a reconnect whose snapshot carries a new id, a reload of the mapper, the topic missing from the Windows menu, and an older proxy that is never asked for it and shows no problem. `e2e/header-rows.spec.ts` drives a mocked view with `header_rows` and checks the band's height, clipping, colours and width. `e2e/a11y.spec.ts` runs axe with the Load submenu open, with the Save dialog open, with the Map window's room menu and its exit submenu open, and with a plugin action's form and the delete room confirmation open.

## Plugin menu

The menu bar has a **Plugins** menu that lists the plugins the proxy has loaded, grouped by package, and
opens a window for one of them with its settings, commands and help. The proxy side is core's
`plugins.web.plugins` plugin, which answers `web.plugins.get` and `web.plugins.set` and publishes the
`web.plugins.state` topic ([core docs](https://github.com/endavis/bastproxy/blob/main/docs/web/plugins.md));
this section is the client. The menu is hidden while the hello's `topics` lack `web.plugins.state`
(as Layouts is while the proxy has no layouts plugin), so a proxy without the plugin looks as before.

| File                               | Holds                                                                                                                                                                                                                                  |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/plugins/plugins.ts`           | The types, `BUILT_IN_TABS`, `parsePluginState`, `getPlugin`, `groupByPackage`, `fetchPlugin`, `setSetting`, `restoreDefault`, `isModified`, `matchesFilter`, `groupCommands`, `pluginCommandLine`, `settingText` and `pluginErrorText` |
| `lib/plugins/commandLine.ts`       | `buildCommand`, `missingRequired`, `quoteArgument`, `isSwitch` and `isMulti`: the command line a form builds from argument data                                                                                                        |
| `lib/plugins/help.ts`              | `helpBlocks` (headings, lists, code and paragraphs) and `inlineCode`: the Help tab's text as data, rendered without `{@html}`                                                                                                          |
| `lib/plugins/colourCode.ts`        | `codeColour` (a colour code to `#rrggbb`) and `nearestCode` (a `#rrggbb` to the nearest palette code)                                                                                                                                  |
| `lib/plugins/roles.ts`             | `PLUGIN_ROLES` and the `roleColours` attachment: one `--plugin-*` custom property per kind of text                                                                                                                                     |
| `lib/plugins/menu.ts`              | `pluginMenuItems(state, open, popped, bringBack)`: one group per package, one item per plugin, `<name> (popped out)` for a popped one                                                                                                  |
| `lib/plugins/PluginWindow.svelte`  | A `WindowShell` named `<plugin name> plugin`, with the tabs Settings, Commands and Help                                                                                                                                                |
| `lib/plugins/PluginContent.svelte` | The tab contents, the fetch of the plugin's detail, the filter and `sendLine` (a child of the shell, because only a child can declare the tabs)                                                                                        |
| `lib/plugins/PluginViewTab.svelte` | One extra tab: `ViewNodes`; a link runs through `callLink` and its reply goes to the main output with `showLinkResult`                                                                                                                 |
| `lib/plugins/PluginHeader.svelte`  | The plugin's name (`h2`), version, purpose, and Reload and Unload (Unload asks Yes or No)                                                                                                                                              |
| `lib/plugins/SettingsList.svelte`  | Restore all defaults (with its confirmation) and the rows                                                                                                                                                                              |
| `lib/plugins/SettingRow.svelte`    | One compact setting row: the control, the modified marker, the default, Restore, the check flash, the refusal and the answer                                                                                                           |
| `lib/plugins/CommandRow.svelte`    | One command's form, Run and Insert                                                                                                                                                                                                     |
| `lib/plugins/HelpText.svelte`      | The help blocks as elements                                                                                                                                                                                                            |
| `lib/terminal/insert.ts`           | `insertText` and `onInsertText`: how Insert reaches the input line (`InputLine.svelte` subscribes); a copy of the pattern in `activity.ts`                                                                                             |

**Pop out.** A plugin window has **Pop out** in its Layer group like a data window. The window then
leaves the main page (its in-memory state is dropped), the Plugins menu labels the plugin
`<name> (popped out)`, and choosing that entry opens the window again and closes the tab. Plugin
windows are not saved, so a popped plugin is tracked in memory and found again after a reload of the
main page by its `alive` answer (see Pop-out windows).

**Data.** `App.svelte` follows `web.plugins.state` with `connection.watch`, whose snapshot and updates
both hold `{plugins, settings}`. The topic is not offered as a data window under Window > Windows. Before
the first snapshot the menu shows one disabled "Waiting for plugins..." item. A plugin window fetches
`web.plugins.get` when it opens and again when its plugin comes back after an unload or reports a new
version; between those, the live values come from the topic, so a change made by another client or the
`set` command shows at once. The answer to a change is shown until the next snapshot.

**Extra tabs.** `web.plugins.get` may carry a `tabs` field, a raw view `tabs` node (core#1019).
`fetchPlugin` parses it with `parseView` into `PluginDetail.tabs`: null when the field is missing
(an older proxy), an empty list when it holds nothing usable; a tab whose label is a built-in one
(`BUILT_IN_TABS`) or an earlier one is skipped with a warning. `PluginContent` declares the built-in
tabs and then the extra labels, and draws the active extra tab with `PluginViewTab`, so no code is
specific to a tab; `ViewRenderer` is not used because the window's tab bar is its own. They have no
filter box. Links run through `source.call` (`connection.call`), the same path as a view link. The
extra tabs follow the plugin's data: a snapshot with the same version refetches `web.plugins.get`
and replaces only `detail.tabs` (drafts and answered values stay), but only once an answer has
carried `tabs`, so an older proxy sees no extra request. A new version does a full load; a refresh
asked for during a load runs after it, a stale answer is dropped, and a failed refresh keeps the old
tabs and warns. While the plugin is not in the snapshot the extra tabs are not declared.

**Windows.** One window per plugin, kept in `App.svelte` state and not saved to `localStorage` or in
layouts (a layout holds topic windows). Choosing a plugin that is open raises it. A plugin that is
unloaded leaves its window open saying it is not loaded.

**Header.** `PluginHeader` shows the name as an `h2` (command groups and help headings are `h3` and
below, so no level is skipped), `version <n>` and the purpose. **Reload** (when `can_reload`) and
**Unload** (when `can_unload`) send `#bp.core.pluginm.reload|unload <id>` through `send`, the input
bar's path, and tell the result panels a command was sent. Unload asks Yes or No first; Reload does
not. Both are disabled in a view-only session. When `send` returns false (the socket is not open), the
Run, Reload and Unload buttons publish `notSentLines()` through `showLinkResult` instead of failing
silently.

**Settings.** Each setting is one compact row (`SettingRow`). A `bool` is a checkbox that sends
`"true"` or `"false"` when toggled; an `int` or `float` is a number input; any other scalar is a text
field. There is no Set button: a text or number field applies on Enter or blur, through `keydown` and
`blur` handlers and not `change`, because Chromium fires `change` on every spinner click. A draft equal
to the current value, or equal to the draft the proxy just refused, is not sent again; Escape reverts;
the field stays enabled while a change is in flight, so a blur is never lost. After the proxy accepts
a change a check mark shows for 1.5 seconds. A setting whose value differs from its default
(`isModified`, compared as text) is marked **modified** and shows its default and a **Restore** button,
which sends `default: true`; an unmodified row has no Restore. **Restore all defaults** (disabled
when nothing is modified, and in a view-only session) asks Yes or No, then restores every modified
setting that is neither `readonly` nor `secret`, one request at a time, and stops at the first refusal
with an alert naming the setting. The value is always sent as a string; a refused value shows the
proxy's own message in a `role="alert"` under the row. A list or table value is shown read-only and can
only be restored; a `readonly` setting cannot be changed; a `secret` setting shows "not viewable".
A filter (`matchesFilter`: every word, case-insensitive, over the name and help) narrows the list.
In a view-only session (`ConnectionState.viewOnly`) every control that changes something is disabled;
the proxy also refuses the request with `view_only`.

A setting has no dropdown for fixed values: core's `setting_entry` sends no `choices`, so the client
cannot know them. Adding `choices` to the setting entry is a core change; until then those settings
are text fields. Command arguments do carry `choices` and get a `<select>`.

**Colour settings.** Core accepts one colour code, not hex: `@` and a letter (`krgybmcw` for 0 to 7,
upper case for 8 to 15), or `@x` or `@z` with 1 to 3 digits. A `color` row keeps the code text field
and adds a native `<input type="color">` as a swatch and picker. `codeColour` maps the code to hex
through `xtermColour`; a pick is converted by `nearestCode` (the nearest of the 256 palette entries by
RGB distance, a letter code for 0 to 15) before it is sent.

**Commands.** Commands are grouped by their `group` under `h3` headings (`groupCommands`, in order of
first appearance; an empty group is "Other"). `CommandRow` builds a form from the argument data core
sends (`flags`, `default`, `nargs`, `choices`, `required`): a text field per argument, a `<select>` for
one with `choices`, a checkbox for a switch (`isSwitch`: it has a flag and `nargs` 0 or a boolean
default), and a hint to separate values with spaces for `nargs` `*`, `+` or a count over one.
`buildCommand` writes options as `--flag value` and positionals in order, quotes a value that has a
space or quote (`quoteArgument`), and puts options first with a `--` before positionals when one starts
with a dash. **Run** is disabled until `missingRequired` is empty; it sends the line through `send`,
the path of the input bar, so the reply shows in the main output and nothing is shown in the window.
**Insert** calls `insertText`, and `InputLine` puts the line in the input without sending it; it works
in a view-only session. The Commands tab has the same filter.
Each command also has a native `<details>` **Help** section, closed by default, with its
description and, per argument, the name (in the `argument` role colour), flags, help, required
marker, default and choices; `data-owns-focus` on it keeps `keepFocus` from stealing the focus on
Space. Core sends a `-h` / `--help` argument by mistake (endavis/bastproxy#1018, not fixed yet), so
`parseCommand` drops it through `isHelpArgument`; the filter can go once #1018 lands.

**Help.** `helpBlocks` turns the help text into blocks (`#` headings from `h3` down, `-` or `*` lists,
fenced or indented code, paragraphs that keep their line breaks) and `inlineCode` splits a line at
backticks. `HelpText.svelte` renders them as elements; the text is never inserted with `{@html}`.

**Colour per role.** `roles.ts` lists the kinds of text, each a `--plugin-<role>` custom property:
`name` (setting and command names), `type` (a setting's type), `value` (current values and command
line values), `default` (default text, the modified marker and bar), `help` (help, description and
purpose text), `argument` (argument names, flags and the required marker) and `header` (the plugin's
`h2`, the group and help headings), plus `saved` (the check mark) and `error`. The seven first ones
each have a colour of their own, so a row reads at a glance. The `roleColours` attachment sets them on
the window body through the CSSOM, so a `style-src` without `'unsafe-inline'` allows it (as
`applyColors` does for the window colours). `name` follows the window's link colour and `value` its
text colour (`--window-link`, `--window-text`), with the fixed colour as a fallback. `roles.test.ts`
checks every fallback is at least 4.5:1 against the default window background `#1a1a1a` and that the
seven are distinct; `e2e/plugins.spec.ts` checks their computed colours differ in the real window. Every second setting row and command entry has a stripe background and each has a rule under it,
both mixed from the window's own text and background colours with `color-mix` (`STRIPE_CSS` and
`RULE_CSS` in `roles.ts`, set as `--plugin-stripe` and `--plugin-rule`), so a colour chosen for the
window carries through; `roles.test.ts` checks every role is at least 4.5:1 on the stripe of the
default theme too. A plugin window
opens at 480 by 400 (`defaultRect` takes a size), larger than a data window, so a row's name, field
and Restore fit side by side.

Tests: `plugins.test.ts`, `commandLine.test.ts`, `help.test.ts`, `colourCode.test.ts`,
`roles.test.ts`, `menu.test.ts`, `lib/terminal/insert.test.ts`, `InputLine.test.ts`,
`PluginWindow.test.ts` (with `testing/PluginHarness.svelte`, which lets a test send the window a new
snapshot) and the "App plugins" cases in `App.test.ts` (Run, Insert and Reload).
`e2e/plugins.spec.ts` drives a mocked proxy (`pluginProxy` in `e2e/socket.ts`): the grouped menu, the
three tabs, changing a number and a toggle with Enter, Restore, Restore all defaults, a refused value,
a command form with Insert, Run, view-only, an unload and reload, and closing. `e2e/a11y.spec.ts` runs
axe on each tab. `e2e-integration/plugins.spec.ts` changes a setting of the cookbook plugin on a real
proxy and puts the default back; it skips itself when `/data/` does not list `web.plugins.state`, as a
core checkout without `plugins.web.plugins` (endavis/bastproxy#919) does.

## Focus

The input line keeps the keyboard unless text is being selected. `lib/terminal/focus.ts` holds all of
it: `keepFocus` (a Svelte attachment on the input) focuses it on mount and listens on the document for a
primary-button `click` and for a printable `keydown` with no Ctrl, Cmd or Alt (AltGr counts as typing),
and `focusInput()` is the one call that returns focus (the menu and About dialog call it when they close; so do the Help entries Proxy pages and Data index, which open `<origin>/` and `<origin>/data/` in a new tab with `window.open(url, "_blank", "noopener")`, the URLs built by `lib/menu/proxyLinks.ts`).
`focusInput()` does nothing when the input is disabled (view only), already focused, text is
selected, or a `dialog[open]` or `[role=menu]` is in the page. A region marked `data-owns-focus` (the
menu bar and the dialog) keeps its own focus: `ownsFocus()` makes the document click and key handlers
ignore it. Escape in the menu moves the focus to the Help button; when About closes the focus goes to
the input, or to Help in a view-only session. A click on a text control and a key pressed on an input, textarea, select, button or link are
left alone. `App.svelte` calls `focusInput()` each time the connection becomes `open`, so a reconnect
refocuses. The output panel keeps `tabindex="0"` so it can be scrolled by keyboard; Tab and the arrows
are not redirected. `e2e/focus.spec.ts` covers this in Chromium.

## Browser smoke test

`e2e/smoke.spec.ts` is a Playwright test in Chromium against `vite preview` of `dist/` (so it tests
what the proxy serves). `vite.config.ts` gives the preview the proxy's `/webclient/` CSP
(`style-src 'self'`), and `page.routeWebSocket` mocks `/ws`, so no WebSocket server is needed. The test
checks coloured output, that `<b>world</b>` stays literal, the `.prompt` line, that typing `look` sends
`{"v":1,"type":"input","text":"look"}`, that `cols` is sent and gets smaller when the viewport narrows,
and that no `pageerror` or console error (including a CSP violation) occurs.

`e2e/a11y.spec.ts` runs axe-core (`@axe-core/playwright`) on these states, with the two Layouts ones listed above added: connected with output and a
prompt, not logged in (close code 4001), view only, scrolled up with the "Jump to newest" button, the
Help menu open (without output, since axe cannot judge text a popup covers), the About dialog open,
a data window open, a data window with Font and Type open (the window dragged left so the nested lists open beside it, since axe cannot judge text a menu covers), the Windows list with a window's Options open, Appearance with the Color list and its separator open, a window with a custom colour and a transparency, the Appearance dialog open on Global and on a window with **Use global** unticked, a hinted data window open and an output link with its result shown.
`e2e/window-actions.spec.ts` sends each `window_action` through the mocked socket and checks the window (shown, hidden, layer, shaded, header peek, locked, no title bar, no tab strip, no resize corner, line and tab limits, anchors), the menu items of a view with `window_action`, a view-only session and a popped-out topic.
`e2e/output-links.spec.ts` covers a click (call sent, result shown, focus back on the input), Enter, a drag that selects no text, a view-only refusal, a replayed link, and the result clearing on the next command, the next output and the ×, plus a link with a `prompt` (the dialog, one call with the typed value, Escape sending nothing). `e2e/windows.spec.ts` also covers a dropdown that starts on the shown tab (a menu item, a submenu child and a span link) and sends the chosen value, and a menu item and a submenu child with a `prompt` (dialog by role and name, first field focused, default filled, OK disabled until the required field is filled, Enter sending one call with the fixed and typed args, Cancel and Escape sending nothing with the focus back), `e2e/popout.spec.ts` the same, and a dropdown preselected from the tab shown in the popped-out tab; `e2e/output-links.spec.ts` also covers an output link's dropdown starting on its default; `e2e/windows.spec.ts` also covers a text field with `default_from` starting on the fill of the shown tab and following the dropdown until typed in, `e2e/popout.spec.ts` the same in the popped-out tab, `e2e/output-links.spec.ts` an output link's text field filled from its dropdown, `e2e/output-links.spec.ts` also an output link's checkbox list listing only the picked choice's `options` subset, dropping the hidden ticks and sending only the listed ones; `e2e/a11y.spec.ts` runs axe with the dialog open, with a dropdown too and with a filled text field; `e2e/windows.spec.ts` also covers a menu item's colour picker (default checked and focused, ArrowDown moving 16 in the grid, a grid pick sent as one call, Escape sending nothing) and `e2e/a11y.spec.ts` runs axe with a colour picker open.
No rule is disabled. axe reports text with a 1:1 contrast ratio, such as black on black, as
"incomplete" and not as a violation, so the test fails on an incomplete `color-contrast` result too.
`e2e/layout.spec.ts` checks, at 1280x800 and 375x667, that the page neither scrolls nor overflows
sideways, that the input line sits inside the window with the status bar below it at the bottom, and that the
output panel fills the space between the header and the input line, also with the Help menu and the
About dialog open. `e2e/menu.spec.ts` covers the URL each of Proxy pages and Data index opens, About's contents (the table, its column headers, each link in its component's row, the package rows, the dev tag and a malformed `packages` that still connects), closing it (x, Escape, backdrop) with the
focus returning to the input, the keyboard-only flow, and the focus rules above. `e2e/socket.ts` holds the mock frame
builders these tests share, and `e2e/windowMenu.ts` the menu paths (`toggleWindow`: Window, Windows, the topic, Enable; `openWindowMenu`: a window's own menu and a path of groups). `e2e/session.spec.ts` closes the mocked socket before any hello and answers `/data/` with 401 (the dialog, its link target, axe, focus, Escape, no further sockets) or 200 (the client keeps reconnecting and shows no dialog). `e2e/window-copy-text.spec.ts` copies the second tab's text exactly from the window menu and checks the Copied notice, the selected fallback box when the clipboard refuses, and that Copy text is the last top-level entry. `e2e/windows.spec.ts` covers opening, updating and closing a window with the
input keeping the focus, the keyboard menu flow, mouse drag and resize clamped to the viewport, keyboard
move and resize, reload persistence, blocked storage, `topic_removed` and the waiting and unavailable
states, all asserting no page or console error. It also covers hinted windows: one that opens on an update
with labelled fields, the input still focused and a countdown (`page.clock`), the empty text, hiding on empty data
(and staying hidden after a reload), the focus returning to the input when the hidden window held it,
and Auto off, set in the window menu, surviving a close and a reload. It also grows and shrinks an auto-sized window as rows come and go. It also re-fits an auto-sized window when `details` rows open and close, with no vertical overflow. It also shades a window (the body
hides, the arrows still move it, a reload keeps it shaded, the title-bar **Restore** button brings it back, and the menu has no Shade or Restore item). It also picks a font from the window menu (Appearance, Font, then Type or Size: the body's computed font changes, a reload keeps it, each **Default** clears its half). It opens the Font submenu in a window dragged to the bottom-right corner of a small viewport and checks every list stays inside it, and drives the Font group with the keyboard (Enter, Space and Right open it and it stays open; Left closes it). It also checks that **Options** is disabled for a closed window and lists the window's own menu for an open one, runs an item from it, chooses a colour (Appearance, Color, a part, **Choose...**, then a value set on the colour input) that survives a reload and clears with **Default**, makes colours the global defaults with **Make these the global defaults**, clears one window with **Reset all colours**, drives the Appearance dialog (a global Text colour recolouring open and later windows live and after a reload, Cancel restoring it, a window's own Background overriding Global and **Use global** going back, **Larger** stepping from a global size, Escape returning the focus to the command line), fades the background with a 50% transparency while the text colour stays, and shows **Table header** and **Cell borders** only for a window with a table. It also raises a window on click, sends one to the back from its menu (Layer), keeps the order after a reload and checks the menu bar popups stay above the windows.
`a11y.spec.ts` and `layout.spec.ts` each add a state with a
window open; `a11y.spec.ts` also checks the window menu open, closed and with Auto off, a shaded window, and a window menu holding a view's items. `windows.spec.ts` also opens that menu from the keyboard, runs an item with Enter, shows the answer and follows a new view's checked state. `e2e/socket.ts` builds the `hello` (with topics and optional `topic_hints` and `packages`), `snapshot`, `update` and `topic_removed` frames.

`e2e/output-perf.spec.ts` replays 5000 lines, streams 300 coloured ones and asserts that all
300 reach the DOM in at most one update and one scroll to the end per animation frame (it logs the frame
gaps p50, p95 and max but does not assert them, as they depend on the machine), the panel stays pinned with no "Jump to
newest" button, the cap of 5000 `.line` children holds and no page or console error occurs.

`e2e/output-pinning.spec.ts` streams 30 bursts of long wrapping lines 25 ms apart and asserts that the
panel never shows "Jump to newest" and ends at the bottom. It also checks that a mouse wheel up and
PageUp unpin, that the jump button re-pins, and that resizing the viewport while pinned keeps the newest
line in view.

`web_e2e` is part of `doit code_check` and runs `web_build` first. Chromium is installed once with
`uv run doit web_browsers`, which installs the browser into Playwright's user cache and not the system
libraries it needs (on Linux, install those with your package manager, or in CI use
`npx --no playwright install --with-deps chromium`). `web_browsers` is not part of `code_check`, so nothing
downloads silently. Without Chromium `web_e2e` fails with a message naming `uv run doit web_browsers`
(`e2e/global-setup.ts`); it never skips. Playwright's output goes to `src/web/test-results/`, which
`doit code_cleanup` removes.

## Integration test against a real proxy

The mocked suite above answers every frame itself, so a change in the proxy that breaks the
client passes it. `uv run doit web_integration` runs the built app against a real bastproxy:

```bash
BASTPROXY_CORE_DIR=/path/to/bastproxy uv run doit web_integration
```

`BASTPROXY_CORE_DIR` is a checkout of `endavis/bastproxy`; the task fails naming the variable when
it is unset or holds no `src/bastproxy`. The task builds the app, then:

1. makes a throwaway profile under `tmp/web-integration-*` (the proxy's `BASTPROXY_HOME`) with
   the web server on a free loopback port, `src/web/dist` as its `clientdir`, no persisted sessions,
   two random passwords (the proxy password and the view password) and the fixture plugin;
2. runs `uv sync --no-dev --frozen` for the checkout into a throwaway environment inside the
   profile (`UV_PROJECT_ENVIRONMENT`), then starts `bastproxy` from it with no MUD, on free
   ports (never 9998 or 9999), and waits for `/login` to answer;
3. runs `npm run e2e:integration` (`playwright.integration.config.ts`, the specs in
   `src/web/e2e-integration/`), with the URL and passwords in the environment, never printed;
4. always stops the proxy (SIGTERM to its process group, SIGKILL after 15 s) and deletes the profile.

The task never changes the core checkout: its `.venv` is not synced, its lock file is not updated
and no bytecode is written there (`tests/test_web_integration_task.py` checks the environment of
both `uv` commands). It is POSIX only, because it stops the proxy by killing its process group, and it is not part of
`code_check`: it needs a bastproxy checkout and Chromium (`uv run doit web_browsers`). Use `127.0.0.1`,
not `localhost`: the proxy checks the `Origin` of a login.

The specs log in through the real login form (`e2e-integration/proxy.ts`) and cover:

- `output-links.spec.ts`: `#bp.test.cookbook.links` prints a line with a link, and a click runs
  `test.cookbook.greet` and shows "Hello, Ann!" (it fails when a proxy change drops the link);
- `view-menu.spec.ts`: the window menu of a view from the fixture plugin
  (`e2e-integration/proxy-plugins/bpwce2e`, which the task copies into the profile's `plugins/`; its files are stored as `*.py.tmpl` so no tracked `.py` file sits under `src/web`, where bandit does not look, and the copy drops the suffix)
  has a checked item, an item that runs a command, a display-only checked item and a badge;
- `header-rows.spec.ts`: the "Cookbook header" window, cycled with `#bp.test.cookbook.header
empty|short|long`, keeps its header band the same height and clips long text;
- `topics.spec.ts`: unloading the cookbook plugin (`#bp.core.pluginm.unload plugins.test.cookbook`)
  closes a moved "Cookbook status" window and removes the three cookbook entries from Window >
  Windows (the fixture's "Integration menu" stays); loading it again brings the entries back and
  reopens the window at the same left and top;
- `plugins.spec.ts`: Plugins > the cookbook plugin opens a window whose `greeting` setting changes
  and is restored to its default, and whose Commands and Help tabs show; it skips when the proxy lacks
  `web.plugins.state`;
- `window-actions.spec.ts`: the fixture's `#bp.bpwce2e.menuview.window <action> [value]` command sends
  each of the 14 window actions for the "Integration window" provider (`bpwce2e.menuview.windowed`),
  and the spec checks the window each time (show, hide and toggle; front and back against "Integration
  menu"; shade and header_shade; lock by a refused drag; titlebar, with its menu kept under Windows >
  topic > Options; tabline, resize, max_lines, max_tabs and position); the window's own menu items
  (Place, Keep 2 lines, Max 1 tab, Lock on, Shade, Hide) act on the window and send no command,
  also in a view-only session, which follows an owner's actions; and `#bp.test.cookbook.window` shows,
  shades and places the cookbook's status window. Every test fails on a console or page error;
- `popout.spec.ts`: "Cookbook status" popped out from its window menu opens a tab that shows the window
  alone, `#bp.test.cookbook.greet` in the main page updates the tab's visit count live, the main page
  hides the window and marks it "(popped out)", a reload of the main page keeps it hidden, closing the
  tab brings it back, and popping out again and choosing the "(popped out)" entry closes the tab;
- `map-run.spec.ts`: the fixture's `bpwce2e/mapview` plugin (`#bp.bpwce2e.mapview.seed` stores three rooms
  in a row, `#bp.bpwce2e.mapview.run` reports a run through `character.running.set`) on a loaded
  `plugins.client.mapper`; a moved Local Map comes back after a typed `#bp.client.mapper.goto 3` or a
  reported run, also in a view-only session in another context and in a popped-out tab, and after a
  reload of the mapper; the run topic is not in the Windows menu. Against a core that does not list
  `client.mapper.run` it skips all but the older-core case, which checks that the topic is never
  subscribed and nothing is logged; against one that lists it, it skips that case;
- `tab-report.spec.ts`: the "Cookbook tabs" footer (`Last opened: <tab>`, set by the cookbook's
  `web_tab_selected` listener) shows the tab the window reported: the first render, a tab the view
  selects, a click and a click back, a new browser context with no saved choice, and a click in a
  popped-out window;
- `view-prompt.spec.ts`: the cookbook's "Select and relabel a tab" menu item (core #1069) opens a
  dialog with the Tab field, a dropdown of the three tabs, focused and starting on "one"; OK with a
  tab and a label selects and relabels it and shows "The selected tab is now two"; Cancel and Escape run
  nothing; the dropdown starts on the tab the window shows (core #1073); a popped-out window asks in its
  own tab and the result shows on the main page; the "Rename a cookbook tab" item of the "Integration
  menu" fixture (`bpwce2e/menuview`, core #1077) starts its Label field on the fill of the picked tab
  (an empty fill leaves it blank, no fill uses the label), follows the dropdown until typed in, and
  sends the pick and the label. Each test
  puts the tabs view back as `view-tabs.spec.ts` expects it;
- `view-prompt-multi.spec.ts`: the "Integration menu" fixture's `echo` command and its "Pick channels"
  and "Edit captures" items (core #1086, #202): the checkbox list starts on its default ticks, takes
  All and None and sends the ticked values in choice order; nothing ticked sends only the fixed args;
  the ticks follow the source dropdown's list fill until a box is changed; Cancel and Escape run
  nothing; a popped-out window asks in its own tab. Its "Edit captures by tab" item (core #1098, #216)
  has source choices with `options`: the list shows only the picked choice's subset, an empty subset
  shows the note, hidden ticks are dropped on a change of pick and only listed ticks are sent;
- `view-prompt-colour.spec.ts`: the fixture's "Pick a colour" and "Colour by tab" items (core #1102,
  #220): the colour picker starts on its default (`@R`, focused), a grid pick is sent as the code
  (the `echo` command shows `@` as `@@`), a `default_from` picker follows the dropdown's colour fill
  until a colour is picked, and Cancel and Escape run nothing;
- `follow-end.spec.ts`: the fixture's "Integration follow" window (`bpwce2e/followview`, a
  `follow_end` view of two 40-line tabs, grown with `#bp.bpwce2e.followview.add`) opens at the
  bottom, stays there when lines are added, keeps its position when the reader scrolled up, and opens
  the other tab at the bottom;
- `view-tab-removed.spec.ts`: the fixture's "Integration dynamic tabs" window (a second provider of
  `bpwce2e/followview`; `#bp.bpwce2e.followview.hide`, `show`, `select`, `mode`, `dynreset`) shows the
  neighbouring tab when the shown tab is removed, in the window's tab bar, in a strip inside the view
  and in a popped-out window, and the proxy receives the report;
- `auto-width-live-reopen.spec.ts`: the fixture's four "Integration load 1" to "4" windows
  (`bpwce2e/followview`, fifteen rows whose length changes on every tick, the fourth with tabs;
  `#bp.bpwce2e.followview.load <ms>` changes them every `<ms>` milliseconds, `0` stops) are put on Auto
  size under a 30 ms load, then two are closed and opened again, and a saved layout is loaded; every
  window is drawn with content each time and the page logs no error (#204, a Svelte bug that left a
  reopened auto-size window undrawn when an effect wrote the window store);
- `open-on-first-view.spec.ts`: the fixture's "Integration first view" provider (`bpwce2e/followview`,
  hint `open_on_first_view`; `#bp.bpwce2e.followview.firstview <n|none>` sets its data) opens
  nothing while empty, opens its window on the first data and stays closed after the user closes it
  (#219);
- `session.spec.ts`: `#bp.core.web.logout` ends the session, the "Login expired" dialog shows and
  its link logs in again;
- `hello.spec.ts`: a full session can send and About shows the proxy's version; About lists the
  fixture package (`bpwce2e`, version `0.0.1.dev1+gfixture`) with its link and a dev tag; a view-only
  session (view password) shows its notice, cannot send, and a menu item is refused.

To add a scenario, add a spec to `e2e-integration/` that calls `login(page, PASSWORD)` (or
`VIEW_PASSWORD`). If it needs a proxy feature the bundled plugins lack, add it to the fixture
plugin, which follows the plugin cookbook of the proxy. Assert what the real proxy sends, not
what you expect it to say.

CI runs it in the `integration` job against `main` of `endavis/bastproxy`, not a pinned release:
the point is to catch a proxy change that breaks this client before the next release does. A red
job on a change that did not touch the client means `main` of the proxy changed; fix the client or
the proxy, whichever is wrong. The mocked suite stays as it is: it is fast, runs in `code_check`, and
covers states a real proxy cannot be made to show on demand.
