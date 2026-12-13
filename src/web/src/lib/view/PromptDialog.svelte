<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  import type { PromptField } from "./model";
  import { followChoice, initialValues, promptReady } from "./prompt";

  let {
    title,
    hint,
    fields,
    tab = null,
    onsubmit,
    oncancel,
  }: {
    /** The label of the link or menu item, which names the dialog. */
    title: string;
    /** The command line the link runs. */
    hint: string;
    fields: readonly PromptField[];
    /** The id of the tab the window shows, for a choices field that starts on it. */
    tab?: string | null;
    /** Called with the field values in order, as typed (the caller trims them). */
    onsubmit: (values: string[]) => void;
    /** Called when the dialog closes any other way: Cancel, Close, Escape or a backdrop click. */
    oncancel: () => void;
  } = $props();

  const id = $props.id();
  const titleId = `prompt-title-${id}`;
  const hintId = `prompt-hint-${id}`;

  // The fields start with their defaults once; later changes to the prop do not overwrite typing.
  // svelte-ignore state_referenced_locally
  let values = $state(initialValues(fields, tab));
  // Fields the user has typed in; a `default_from` field stops following its choice once edited.
  // svelte-ignore state_referenced_locally
  let edited = $state(fields.map(() => false));
  const ready = $derived(promptReady(fields, values));
  // Every required field is filled yet a blank field sits before a filled one.
  const gap = $derived(
    !ready &&
      fields.every((field, index) => !field.required || (values[index] ?? "").trim() !== ""),
  );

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
    if (!ready) return;
    onsubmit([...values]);
  }
</script>

<dialog
  data-owns-focus
  aria-labelledby={titleId}
  aria-describedby={hintId}
  {@attach modal}
  onclose={oncancel}
>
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
    <p id={hintId} class="hint">{hint}</p>
    {#each fields as field, index (field.name)}
      <label for={`${id}-field-${String(index)}`}>
        {field.label}{field.required ? "" : " (optional)"}
      </label>
      {#if field.choices !== undefined}
        <!-- svelte-ignore a11y_autofocus -->
        <select
          id={`${id}-field-${String(index)}`}
          autofocus={index === 0}
          aria-required={field.required}
          bind:value={values[index]}
          onchange={(event) => {
            values = followChoice(fields, values, edited, index, event.currentTarget.value);
          }}
        >
          {#if !field.required}
            <option value=""></option>
          {/if}
          {#each field.choices as choice (choice.value)}
            <option value={choice.value}>{choice.label}</option>
          {/each}
        </select>
      {:else}
        <!-- svelte-ignore a11y_autofocus -->
        <input
          id={`${id}-field-${String(index)}`}
          type="text"
          autocomplete="off"
          autofocus={index === 0}
          aria-required={field.required}
          placeholder={field.placeholder}
          bind:value={values[index]}
          oninput={() => {
            edited[index] = true;
          }}
        />
      {/if}
    {/each}
    {#if gap}
      <p class="note">Fill the empty field before the ones after it.</p>
    {/if}
    <div class="actions">
      <button type="submit" disabled={!ready}>OK</button>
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
  input,
  select {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.25rem;
  }
  p {
    margin: 0;
  }
  .hint {
    color: #c9c9c9;
    font-family: monospace;
    overflow-wrap: anywhere;
  }
  .note {
    color: #c9c9c9;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }
</style>
