<script lang="ts">
  import type { WindowTabs } from "../tabs";

  let {
    tabs,
    names,
    follow,
  }: {
    tabs: WindowTabs;
    names: readonly string[];
    /** Ask the shell to follow a tab after declaring, as a view's `selected` does. */
    follow?: { id: string; first: boolean };
  } = $props();

  $effect(() => {
    tabs.declare(names.map((name) => ({ id: name, label: name })));
  });

  $effect(() => {
    if (follow !== undefined) tabs.follow(follow.id, follow.first);
  });
</script>

{#each names as name (name)}
  {#if tabs.active === name}
    <p class="section">Section {name}</p>
  {/if}
{/each}
