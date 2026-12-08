<script lang="ts">
  import type { PluginSummary } from "./plugins";

  let {
    summary,
    disabled = false,
    reload,
    unload,
  }: {
    summary: PluginSummary;
    /** True in a view-only session: Reload and Unload do nothing. */
    disabled?: boolean;
    reload: () => void;
    unload: () => void;
  } = $props();

  let confirming = $state(false);
</script>

<header class="plugin-header">
  <div class="title">
    <h2>{summary.name}</h2>
    {#if summary.version !== ""}<span class="version">version {summary.version}</span>{/if}
    {#if summary.purpose !== ""}<span class="purpose">{summary.purpose}</span>{/if}
  </div>
  {#if summary.canReload || summary.canUnload}
    <div class="actions">
      {#if summary.canReload}
        <button type="button" {disabled} onclick={reload}>Reload</button>
      {/if}
      {#if summary.canUnload}
        {#if confirming}
          <span class="confirm" role="group" aria-label="Confirm unload">
            Unload {summary.name}?
            <button
              type="button"
              {disabled}
              onclick={() => {
                confirming = false;
                unload();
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
            {disabled}
            onclick={() => {
              confirming = true;
            }}
          >
            Unload
          </button>
        {/if}
      {/if}
    </div>
  {/if}
</header>

<style>
  .plugin-header {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    margin-bottom: 0.25rem;
  }
  .title {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
    flex-wrap: wrap;
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: var(--plugin-header, #6fd3e0);
  }
  .version,
  .purpose {
    font-size: 0.85em;
    color: var(--plugin-help, #c9c9c9);
  }
  .actions,
  .confirm {
    display: flex;
    gap: 0.25rem;
    align-items: center;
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
