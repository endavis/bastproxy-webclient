<script lang="ts">
  import { applyWidth, type TableNode, type ViewLink, type ViewRow } from "./model";
  import ViewSpans from "./ViewSpans.svelte";

  let { table, onlink }: { table: TableNode; onlink: (link: ViewLink) => void } = $props();

  // A cell for each column: a short row leaves the rest empty, a long one loses the extras.
  function cells(row: ViewRow): ViewRow["cells"] {
    return table.columns.map((_, at) => row.cells[at] ?? []);
  }
</script>

<table>
  <colgroup>
    {#each table.columns as column (column.id)}
      <col
        {@attach (element) => {
          applyWidth(element, column.width);
        }}
      />
    {/each}
  </colgroup>
  <thead>
    <tr>
      {#each table.columns as column (column.id)}
        <th
          scope="col"
          class={{ center: column.align === "center", right: column.align === "right" }}
        >
          <ViewSpans spans={column.header} {onlink} />
        </th>
      {/each}
    </tr>
    {#if table.header !== undefined}
      <tr>
        {#each cells(table.header) as cell, at (at)}
          <td
            class={{
              center: table.columns[at]?.align === "center",
              right: table.columns[at]?.align === "right",
            }}
          >
            <ViewSpans spans={cell} {onlink} />
          </td>
        {/each}
      </tr>
    {/if}
  </thead>
  <tbody>
    {#each table.rows as row, index (index)}
      <tr>
        {#each cells(row) as cell, at (at)}
          <td
            class={{
              center: table.columns[at]?.align === "center",
              right: table.columns[at]?.align === "right",
            }}
          >
            <ViewSpans spans={cell} {onlink} />
          </td>
        {/each}
      </tr>
    {/each}
  </tbody>
  {#if table.footer !== undefined}
    <tfoot>
      <tr>
        {#each cells(table.footer) as cell, at (at)}
          <td
            class={{
              center: table.columns[at]?.align === "center",
              right: table.columns[at]?.align === "right",
            }}
          >
            <ViewSpans spans={cell} {onlink} />
          </td>
        {/each}
      </tr>
    </tfoot>
  {/if}
</table>

<style>
  table {
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.125rem 0.5rem;
    text-align: left;
    border: 1px solid var(--window-cell-border, #3a4560);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  th {
    font-weight: bold;
    color: var(--window-th-text, inherit);
    background: var(--window-th-bg, transparent);
  }
  .center {
    text-align: center;
  }
  .right {
    text-align: right;
  }
</style>
