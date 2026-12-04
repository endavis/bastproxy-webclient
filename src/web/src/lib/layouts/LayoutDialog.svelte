<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  let {
    kind,
    name = "",
    existing = [],
    busy = false,
    error = null,
    onsubmit,
    onclose,
  }: {
    kind: "save" | "rename" | "delete";
    /** The layout renamed or deleted; for a save, the text the field starts with. */
    name?: string;
    /** The names already stored, to say that a save replaces one. */
    existing?: readonly string[];
    busy?: boolean;
    error?: string | null;
    /** Called with the trimmed name (the target's name for a delete). */
    onsubmit: (name: string) => void;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  const titleId = `layout-title-${id}`;
  const inputId = `layout-name-${id}`;
  const heading = $derived(
    kind === "save" ? "Save layout" : kind === "rename" ? "Rename layout" : "Delete layout",
  );
  const submitLabel = $derived(kind === "save" ? "Save" : kind === "rename" ? "Rename" : "Delete");

  // The field starts with `name` once; later changes to the prop do not overwrite typing.
  // svelte-ignore state_referenced_locally
  let value = $state(kind === "rename" ? name : "");
  const trimmed = $derived(value.trim());
  const replaces = $derived(kind === "save" && existing.includes(trimmed));
  const canSubmit = $derived(!busy && (kind === "delete" || trimmed !== ""));

  // showModal() puts the dialog in the top layer, makes the rest of the page inert and gives
  // Escape its native close; a click on the backdrop lands on the dialog itself.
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

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (!canSubmit) return;
    onsubmit(kind === "delete" ? name : trimmed);
  }
</script>

<dialog data-owns-focus aria-labelledby={titleId} {@attach modal} {onclose}>
  <form class="body" onsubmit={submit}>
    <div class="head">
      <h2 id={titleId}>{heading}</h2>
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
    {#if kind === "delete"}
      <p>Delete the layout "{name}"? This cannot be undone.</p>
    {:else}
      <label for={inputId}>{kind === "save" ? "Layout name" : "New name"}</label>
      <!-- svelte-ignore a11y_autofocus -->
      <input id={inputId} type="text" maxlength="64" autocomplete="off" autofocus bind:value />
      {#if replaces}
        <p class="note">A layout with this name is replaced.</p>
      {/if}
    {/if}
    {#if error !== null}
      <p class="error" role="alert">{error}</p>
    {/if}
    <div class="actions">
      <button type="submit" disabled={!canSubmit}>{submitLabel}</button>
      <button
        type="button"
        onclick={(event) => {
          event.currentTarget.closest("dialog")?.close();
        }}
      >
        Cancel
      </button>
    </div>
  </form>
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
    min-width: 18rem;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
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
  input {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.25rem;
  }
  p {
    margin: 0;
  }
  .note {
    color: #c9c9c9;
  }
  .error {
    color: #ff9a9a;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }
</style>
