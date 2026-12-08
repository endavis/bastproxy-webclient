<script lang="ts">
  import { tick, untrack } from "svelte";

  import type { Reply } from "../protocol/types";
  import { onInputSent } from "../terminal/activity";
  import { focusInput } from "../terminal/focus";
  import { spanClass } from "../terminal/spans";
  import { callLink } from "../view/links";
  import type { WindowTabs } from "../windows/tabs";
  import {
    fetchPlugin,
    getPlugin,
    pluginErrorText,
    restoreDefault,
    runsWithoutArguments,
    setSetting,
    type PluginCommand,
    type PluginDetail,
    type PluginSetting,
    type PluginState,
    type Requester,
  } from "./plugins";
  import SettingRow from "./SettingRow.svelte";

  interface Source extends Requester {
    /** Runs a command for its Run button. */
    call?(command: string, args?: string | string[] | null): Promise<Reply>;
  }

  let {
    plugin,
    source,
    snapshot,
    viewOnly = false,
    tabs,
  }: {
    plugin: string;
    source: Source;
    /** The topic's latest snapshot; null before the first one arrives. */
    snapshot: PluginState | null;
    viewOnly?: boolean;
    tabs: WindowTabs;
  } = $props();

  const TABS = ["Settings", "Commands", "Help"];

  const summary = $derived(getPlugin(snapshot, plugin));
  // A new version (the plugin was reloaded) or a return after an unload fetches the detail again.
  const version = $derived(summary?.version ?? null);

  let detail: PluginDetail | null = $state.raw(null);
  let loadError: string | null = $state(null);
  let loadRun = 0;
  // Values the proxy answered to a change, shown until the topic's next snapshot carries them.
  let answered: Record<string, unknown> = $state.raw({});
  let status: Reply["lines"] = $state.raw([]);

  async function load(): Promise<void> {
    loadRun += 1;
    const run = loadRun;
    try {
      const fetched = await fetchPlugin(source, plugin);
      if (run !== loadRun) return;
      detail = fetched;
      loadError = null;
      answered = {};
    } catch (error) {
      if (run === loadRun) loadError = pluginErrorText(error);
    }
  }

  $effect(() => {
    if (version === null) return;
    untrack(() => {
      void load();
    });
  });

  $effect(() => {
    void snapshot;
    untrack(() => {
      answered = {};
    });
  });

  $effect(() => {
    tabs.declare(TABS);
  });

  $effect(() => () => {
    untrack(() => {
      tabs.declare([]);
    });
  });

  // The result of a Run clears on the user's next command.
  $effect(() => onInputSent(() => (status = [])));

  function valueOf(setting: PluginSetting): unknown {
    if (setting.secret) return undefined;
    if (setting.name in answered) return answered[setting.name];
    const live = snapshot?.settings[plugin];
    return live !== undefined && setting.name in live ? live[setting.name] : setting.value;
  }

  async function apply(
    setting: PluginSetting,
    change: { value: string } | { default: true },
  ): Promise<string> {
    try {
      const done =
        "default" in change
          ? await restoreDefault(source, plugin, setting.name)
          : await setSetting(source, plugin, setting.name, change.value);
      if (done.value !== undefined) answered = { ...answered, [setting.name]: done.value };
      return done.message;
    } catch (error) {
      throw new Error(pluginErrorText(error), { cause: error });
    }
  }

  const call = $derived(source.call === undefined ? undefined : source.call.bind(source));

  async function run(command: PluginCommand): Promise<void> {
    status = await callLink(call, { command: command.command });
    await tick();
    focusInput();
  }
</script>

{#if snapshot === null}
  <p class="note">Waiting for plugins…</p>
{:else if summary === undefined}
  <p class="note">This plugin is not loaded.</p>
{:else if detail === null}
  {#if loadError !== null}
    <p class="note error" role="alert">{loadError}</p>
  {:else}
    <p class="note">Loading…</p>
  {/if}
{:else}
  {#if summary.purpose !== ""}
    <p class="purpose">
      {summary.purpose}{summary.version === "" ? "" : ` (version ${summary.version})`}
    </p>
  {/if}
  {#if loadError !== null}
    <p class="note error" role="alert">{loadError}</p>
  {/if}
  {#if tabs.active === "Settings"}
    {#if detail.settings.length === 0}
      <p class="note">This plugin has no settings.</p>
    {:else}
      <ul class="rows">
        {#each detail.settings as setting (setting.name)}
          <SettingRow
            {setting}
            value={valueOf(setting)}
            disabled={viewOnly}
            apply={(change) => apply(setting, change)}
          />
        {/each}
      </ul>
    {/if}
  {:else if tabs.active === "Commands"}
    {#if detail.commands.length === 0}
      <p class="note">This plugin has no commands.</p>
    {:else}
      <ul class="rows">
        {#each detail.commands as command (command.command)}
          <li class="command">
            <div class="line">
              <code>{command.command}</code>
              {#if runsWithoutArguments(command)}
                <button
                  type="button"
                  aria-label="Run {command.command}"
                  disabled={viewOnly}
                  onclick={() => {
                    void run(command);
                  }}
                >
                  Run
                </button>
              {/if}
            </div>
            {#if command.shortHelp !== ""}
              <p class="help">{command.shortHelp}</p>
            {/if}
            {#if command.description !== "" && command.description !== command.shortHelp}
              <p class="help">{command.description}</p>
            {/if}
            {#if command.arguments.length > 0}
              <ul class="arguments">
                {#each command.arguments as argument (argument.name)}
                  <li>
                    <code>{argument.name}</code>
                    {argument.required ? "(required)" : "(optional)"}
                    {argument.help}
                  </li>
                {/each}
              </ul>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    <div class="statuswrap">
      <div class="status" role="status">
        {#each status as line, row (row)}
          <div>
            {#each line as span, index (index)}
              <span class={spanClass(span)}>{span.text}</span>
            {/each}
          </div>
        {/each}
      </div>
      {#if status.length > 0}
        <button
          type="button"
          class="dismiss"
          aria-label="Dismiss command result"
          onclick={() => (status = [])}
        >
          ×
        </button>
      {/if}
    </div>
  {:else if tabs.active === "Help"}
    {#if detail.help.trim() === ""}
      <p class="note">This plugin has no help text.</p>
    {:else}
      <pre class="helptext">{detail.help}</pre>
    {/if}
  {/if}
{/if}

<style>
  .note,
  .purpose {
    margin: 0 0 0.25rem;
  }
  .purpose {
    color: #c9c9c9;
  }
  .error {
    color: #ff9a9a;
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .command {
    padding: 0.25rem 0;
    border-bottom: 1px solid #3a4560;
  }
  .line {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .help {
    margin: 0;
    color: #c9c9c9;
  }
  .arguments {
    margin: 0;
    padding-left: 1rem;
  }
  .helptext {
    margin: 0;
    white-space: pre-wrap;
  }
  .statuswrap {
    position: relative;
  }
  .status {
    white-space: pre-wrap;
  }
  .dismiss {
    position: absolute;
    top: 0;
    right: 0;
    padding: 0 0.25rem;
  }
  button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid #888;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
