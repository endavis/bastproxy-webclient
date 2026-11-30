<script lang="ts">
  import type { FieldHint, ProviderHints } from "../protocol/hints";
  import { formatRemaining, remainingSeconds } from "./countdown";
  import DataView from "./DataView.svelte";

  let { value, hints }: { value: unknown; hints: ProviderHints } = $props();

  let now = $state(Date.now());

  function isRecord(item: unknown): item is Record<string, unknown> {
    return typeof item === "object" && item !== null && !Array.isArray(item);
  }

  function isEmpty(item: unknown): boolean {
    if (item === null || item === undefined) return true;
    if (Array.isArray(item)) return item.length === 0;
    return isRecord(item) && Object.keys(item).length === 0;
  }

  function endTime(name: string, item: unknown): number | null {
    return (hints.countdown ?? []).includes(name) &&
      typeof item === "number" &&
      Number.isFinite(item)
      ? item
      : null;
  }

  const rows = $derived(
    Array.isArray(value) && value.length > 0 && value.every(isRecord)
      ? (value as Record<string, unknown>[])
      : null,
  );
  const record = $derived(isRecord(value) && !isEmpty(value) ? value : null);
  const columns: FieldHint[] = $derived(
    hints.fields ??
      [...new Set((rows ?? (record ? [record] : [])).flatMap((row) => Object.keys(row)))].map(
        (name) => ({ name, label: name }),
      ),
  );
  const shown = $derived(
    rows !== null || record !== null ? "data" : isEmpty(value) ? "empty" : "other",
  );
  const ends = $derived(
    (rows ?? (record ? [record] : [])).flatMap((row) =>
      columns.flatMap((column) => {
        const end = endTime(column.name, row[column.name]);
        return end === null ? [] : [end];
      }),
    ),
  );
  const running = $derived(ends.some((end) => remainingSeconds(end, now) > 0));

  $effect(() => {
    // New data: show it against the current time at once.
    void value;
    now = Date.now();
  });

  $effect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      now = Date.now();
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  });
</script>

{#snippet cell(name: string, item: unknown)}
  {@const end = endTime(name, item)}
  {#if end === null}
    <DataView value={item} />
  {:else}
    <span class="scalar">{formatRemaining(remainingSeconds(end, now))}</span>
  {/if}
{/snippet}

{#if shown === "empty" && hints.empty !== undefined}
  <p class="note">{hints.empty}</p>
{:else if shown === "data" && rows !== null}
  <table>
    <thead>
      <tr>
        {#each columns as column (column.name)}
          <th scope="col">{column.label}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as row, index (index)}
        <tr>
          {#each columns as column (column.name)}
            <td>
              {#if column.name in row}
                {@render cell(column.name, row[column.name])}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
{:else if shown === "data" && record !== null}
  <dl>
    {#each columns.filter((column) => column.name in record) as column (column.name)}
      <dt>{column.label}</dt>
      <dd>{@render cell(column.name, record[column.name])}</dd>
    {/each}
  </dl>
{:else}
  <DataView {value} />
{/if}

<style>
  .note {
    margin: 0;
  }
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
  table {
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.125rem 0.5rem;
    text-align: left;
    border: 1px solid #3a4560;
  }
  .scalar {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
