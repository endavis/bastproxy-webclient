<script lang="ts">
  import Self from "./DataView.svelte";

  let { value }: { value: unknown } = $props();

  function isRecord(item: unknown): item is Record<string, unknown> {
    return typeof item === "object" && item !== null && !Array.isArray(item);
  }

  function text(item: unknown): string {
    if (item === null || item === undefined) return "null";
    if (typeof item === "string") return item;
    return String(item as number | boolean | bigint);
  }

  const rows = $derived(
    Array.isArray(value) && value.length > 0 && value.every(isRecord)
      ? (value as Record<string, unknown>[])
      : null,
  );
  const columns = $derived(
    rows === null ? [] : [...new Set(rows.flatMap((row) => Object.keys(row)))],
  );
</script>

{#if Array.isArray(value)}
  {#if rows !== null}
    <table>
      <thead>
        <tr>
          {#each columns as column (column)}
            <th scope="col">{column}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each rows as row, index (index)}
          <tr>
            {#each columns as column (column)}
              <td><Self value={row[column]} /></td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <ul>
      {#each value as item, index (index)}
        <li><Self value={item} /></li>
      {/each}
    </ul>
  {/if}
{:else if isRecord(value)}
  <dl>
    {#each Object.entries(value) as [key, item] (key)}
      <dt>{key}</dt>
      <dd><Self value={item} /></dd>
    {/each}
  </dl>
{:else}
  <span class="scalar">{text(value)}</span>
{/if}

<style>
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.125rem 0.75rem;
    margin: 0;
  }
  dt {
    font-weight: bold;
  }
  dd {
    margin: 0;
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
  }
  table {
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.125rem 0.5rem;
    text-align: left;
    border: 1px solid var(--window-cell-border, #3a4560);
  }
  th {
    color: var(--window-th-text, inherit);
    background: var(--window-th-bg, transparent);
  }
  .scalar {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
