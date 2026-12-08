<script lang="ts">
  import { tick, untrack } from "svelte";

  import { noteInputSent } from "../terminal/activity";
  import { focusInput } from "../terminal/focus";
  import { insertText } from "../terminal/insert";
  import type { WindowTabs } from "../windows/tabs";
  import {
    fetchPlugin,
    getPlugin,
    pluginErrorText,
    restoreDefault,
    matchesFilter,
    pluginCommandLine,
    groupCommands,
    setSetting,
    type PluginDetail,
    type PluginSetting,
    type PluginState,
    type Requester,
  } from "./plugins";
  import CommandRow from "./CommandRow.svelte";
  import HelpText from "./HelpText.svelte";
  import PluginHeader from "./PluginHeader.svelte";
  import { roleColours } from "./roles";
  import SettingsList from "./SettingsList.svelte";

  interface Source extends Requester {
    /** Sends a line as the input bar does, for the Run button; false when it did not go out. */
    send?(text: string): boolean;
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

  let filter = $state("");

  function detailOf(): PluginDetail | null {
    return detail;
  }

  const visibleSettings = $derived(
    (detailOf()?.settings ?? []).filter((setting) =>
      matchesFilter(filter, setting.name, setting.help),
    ),
  );
  const visibleCommands = $derived(
    (detailOf()?.commands ?? []).filter((command) =>
      matchesFilter(filter, command.command, command.shortHelp, command.description),
    ),
  );

  /** Send the line as if typed and entered: its output shows in the main output. */
  async function sendLine(line: string): Promise<void> {
    if (source.send?.(line) === true) noteInputSent();
    await tick();
    focusInput();
  }
</script>

<div class="plugin" {@attach roleColours}>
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
    <PluginHeader
      {summary}
      disabled={viewOnly}
      reload={() => {
        void sendLine(pluginCommandLine("reload", summary.id));
      }}
      unload={() => {
        void sendLine(pluginCommandLine("unload", summary.id));
      }}
    />
    {#if loadError !== null}
      <p class="note error" role="alert">{loadError}</p>
    {/if}
    {#if tabs.active === "Settings"}
      {#if detail.settings.length === 0}
        <p class="note">This plugin has no settings.</p>
      {:else}
        <input
          class="filter"
          type="search"
          aria-label="Filter settings"
          placeholder="Filter settings"
          autocomplete="off"
          bind:value={filter}
        />
        {#if visibleSettings.length === 0}
          <p class="note">No setting matches the filter.</p>
        {/if}
        <SettingsList
          settings={detail.settings}
          visible={visibleSettings}
          {valueOf}
          disabled={viewOnly}
          {apply}
        />
      {/if}
    {:else if tabs.active === "Commands"}
      {#if detail.commands.length === 0}
        <p class="note">This plugin has no commands.</p>
      {:else}
        <input
          class="filter"
          type="search"
          aria-label="Filter commands"
          placeholder="Filter commands"
          autocomplete="off"
          bind:value={filter}
        />
        {#if visibleCommands.length === 0}
          <p class="note">No command matches the filter.</p>
        {/if}
        {#each groupCommands(visibleCommands) as group (group.group)}
          <section class="group">
            <h3>{group.group === "" ? "Other" : group.group}</h3>
            <ul class="rows">
              {#each group.commands as command (command.command)}
                <CommandRow
                  {command}
                  disabled={viewOnly}
                  run={(line) => {
                    void sendLine(line);
                  }}
                  insert={insertText}
                />
              {/each}
            </ul>
          </section>
        {/each}
      {/if}
    {:else if tabs.active === "Help"}
      {#if detail.help.trim() === ""}
        <p class="note">This plugin has no help text.</p>
      {:else}
        <HelpText text={detail.help} />
      {/if}
    {/if}
  {/if}
</div>

<style>
  .note {
    margin: 0 0 0.25rem;
    color: var(--plugin-help, #c9c9c9);
  }
  .error {
    color: var(--plugin-error, #ff9a9a);
  }
  .filter {
    display: block;
    box-sizing: border-box;
    width: 100%;
    margin: 0 0 0.25rem;
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.0625rem 0.25rem;
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h3 {
    margin: 0.5rem 0 0.125rem;
    font-size: 1em;
    color: var(--plugin-header, #6fd3e0);
  }
</style>
