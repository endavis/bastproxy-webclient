<script lang="ts">
  import type { WindowTabs } from "../tabs";

  let { tabs, names }: { tabs: WindowTabs; names: readonly string[] } = $props();

  $effect(() => {
    tabs.declare(names);
  });
</script>

{#each names as name (name)}
  {#if tabs.active === name}
    <p class="section">Section {name}</p>
  {/if}
{/each}
