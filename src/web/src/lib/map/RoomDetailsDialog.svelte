<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  import DataView from "../windows/DataView.svelte";
  import { isEmpty } from "../windows/empty";

  let {
    title,
    details,
    onclose,
  }: {
    title: string;
    /** The room as the proxy sent it; empty top-level values are left out. */
    details: Record<string, unknown>;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  const titleId = `room-details-title-${id}`;
  const shown = $derived(
    Object.fromEntries(Object.entries(details).filter(([, value]) => !isEmpty(value))),
  );

  // showModal() puts the dialog in the top layer; a click on the backdrop lands on the dialog.
  const modal: Attachment<HTMLDialogElement> = (dialog) => {
    dialog.showModal();
    const onclick = (event: MouseEvent): void => {
      if (event.target === dialog) dialog.close();
    };
    dialog.addEventListener("click", onclick);
    return () => {
      dialog.removeEventListener("click", onclick);
    };
  };
</script>

<dialog data-owns-focus aria-labelledby={titleId} {@attach modal} {onclose}>
  <div class="body">
    <div class="head">
      <h2 id={titleId}>{title}</h2>
      <button
        type="button"
        aria-label="Close"
        onclick={(event) => {
          event.currentTarget.closest("dialog")?.close();
        }}
      >
        ×
      </button>
    </div>
    <div class="data">
      <DataView value={shown} />
    </div>
    <div class="actions">
      <!-- svelte-ignore a11y_autofocus -->
      <button
        type="button"
        autofocus
        onclick={(event) => {
          event.currentTarget.closest("dialog")?.close();
        }}
      >
        Close
      </button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    padding: 0;
    color: #e5e5e5;
    background: #1a1a1a;
    border: 1px solid #888;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 60%);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.5rem 1rem 1rem;
    min-width: 20rem;
    max-width: min(40rem, 90vw);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
    overflow-wrap: anywhere;
  }
  button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid #888;
    cursor: pointer;
  }
  .data {
    max-height: 60vh;
    overflow: auto;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
