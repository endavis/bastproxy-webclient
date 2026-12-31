<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  let {
    title,
    label,
    initial = "",
    hint = "",
    ready = true,
    busy = false,
    error = null,
    maxlength,
    submitLabel,
    onsubmit,
    onclose,
  }: {
    title: string;
    /** The name of the text field. */
    label: string;
    /** The text the field takes once `ready`. */
    initial?: string;
    /** A line under the field. */
    hint?: string;
    /** False while the field's current value is still being fetched: the field and Save stay off. */
    ready?: boolean;
    busy?: boolean;
    error?: string | null;
    maxlength: number;
    submitLabel: string;
    /** Called with the field's text exactly as typed. */
    onsubmit: (text: string) => void;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  const titleId = `room-form-title-${id}`;
  const fieldId = `room-form-field-${id}`;

  let value = $state("");
  let field: HTMLTextAreaElement | undefined = $state();
  const canSubmit = $derived(ready && !busy);

  // The field takes its text once, when it becomes ready; later changes to the props never
  // overwrite what was typed.
  let filled = false;
  $effect(() => {
    if (!ready || filled) return;
    filled = true;
    value = initial;
    field?.focus();
  });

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
    onsubmit(value);
  }
</script>

<dialog data-owns-focus aria-labelledby={titleId} {@attach modal} {onclose}>
  <form class="body" onsubmit={submit}>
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
    <label for={fieldId}>{label}</label>
    <textarea
      id={fieldId}
      bind:this={field}
      bind:value
      {maxlength}
      rows="6"
      disabled={!ready}
      autocomplete="off"></textarea>
    {#if hint !== ""}
      <p class="note">{hint}</p>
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
    min-width: 20rem;
    max-width: min(32rem, 90vw);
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
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  textarea {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.25rem;
    resize: vertical;
  }
  textarea:disabled {
    opacity: 0.6;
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
