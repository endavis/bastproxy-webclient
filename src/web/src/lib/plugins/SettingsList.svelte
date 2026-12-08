<script lang="ts">
  import { isModified, type PluginSetting } from "./plugins";
  import SettingRow from "./SettingRow.svelte";

  let {
    settings,
    visible,
    valueOf,
    disabled = false,
    apply,
  }: {
    /** Every setting of the plugin: Restore all defaults acts on these. */
    settings: readonly PluginSetting[];
    /** The ones the filter lets through, in order. */
    visible: readonly PluginSetting[];
    valueOf: (setting: PluginSetting) => unknown;
    disabled?: boolean;
    apply: (
      setting: PluginSetting,
      change: { value: string } | { default: true },
    ) => Promise<string>;
  } = $props();

  let confirming = $state(false);
  let working = $state(false);
  let error: string | null = $state(null);

  /** What Restore all defaults changes: modified settings that are neither readonly nor secret. */
  const restorable = $derived(
    settings.filter(
      (setting) => !setting.readonly && !setting.secret && isModified(setting, valueOf(setting)),
    ),
  );

  async function restoreAll(): Promise<void> {
    confirming = false;
    working = true;
    error = null;
    try {
      for (const setting of restorable) {
        try {
          await apply(setting, { default: true });
        } catch (failure) {
          const why = failure instanceof Error ? failure.message : String(failure);
          error = `${setting.name}: ${why}`;
          return;
        }
      }
    } finally {
      working = false;
    }
  }
</script>

<div class="bar">
  {#if confirming}
    <span class="confirm" role="group" aria-label="Confirm restore all defaults">
      Restore {restorable.length} setting{restorable.length === 1 ? "" : "s"} to the default?
      <button
        type="button"
        onclick={() => {
          void restoreAll();
        }}
      >
        Yes
      </button>
      <button
        type="button"
        onclick={() => {
          confirming = false;
        }}
      >
        No
      </button>
    </span>
  {:else}
    <button
      type="button"
      disabled={disabled || working || restorable.length === 0}
      onclick={() => {
        confirming = true;
      }}
    >
      Restore all defaults
    </button>
  {/if}
</div>
{#if error !== null}
  <p class="error" role="alert">{error}</p>
{/if}
<ul class="rows">
  {#each visible as setting (setting.name)}
    <SettingRow
      {setting}
      value={valueOf(setting)}
      {disabled}
      apply={(change) => apply(setting, change)}
    />
  {/each}
</ul>

<style>
  .bar {
    margin: 0 0 0.25rem;
  }
  .confirm {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
  }
  .error {
    margin: 0 0 0.25rem;
    color: var(--plugin-error, #ff9a9a);
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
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
