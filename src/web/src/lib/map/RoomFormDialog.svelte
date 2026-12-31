<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  import { formProblem, type FormField, type FormModel, type FormValue } from "./actions";

  let {
    title,
    label = "",
    initial = "",
    hint = "",
    ready = true,
    busy = false,
    error = null,
    maxlength = 2000,
    submitLabel,
    model,
    onsubmit,
    onfields,
    onselect,
    onclose,
  }: {
    title: string;
    /** The name of the text field. */
    label?: string;
    /** The text the field takes once `ready`. */
    initial?: string;
    /** A line under the field. */
    hint?: string;
    /** False while the field's current value is still being fetched: the field and Save stay off. */
    ready?: boolean;
    busy?: boolean;
    error?: string | null;
    maxlength?: number;
    submitLabel: string;
    /**
     * Typed fields in place of the one text area; none at all makes a confirmation. The dialog
     * takes them once, when it opens.
     */
    model?: FormModel;
    /** Called with the text area's text exactly as typed. */
    onsubmit?: (text: string) => void;
    /** Called with the fields and their values once they pass the checks. */
    onfields?: (model: FormModel) => void;
    /** Called when an exit select changes; a model it returns replaces the fields and values. */
    onselect?: (model: FormModel, index: number) => FormModel | null;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  const titleId = `room-form-title-${id}`;
  const fieldId = `room-form-field-${id}`;

  let value = $state("");
  let field: HTMLTextAreaElement | undefined = $state();
  let cancel: HTMLButtonElement | undefined = $state();
  let form: HTMLFormElement | undefined = $state();
  const canSubmit = $derived(ready && !busy);

  // svelte-ignore state_referenced_locally
  let fields = $state<FormField[]>(model?.fields ?? []);
  // svelte-ignore state_referenced_locally
  let values = $state<FormValue[]>(model?.values ?? []);
  /** What is wrong with the typed values, shown until the next edit. */
  let problem = $state<string | null>(null);
  const shown = $derived(problem ?? error);

  // The note's text area takes its text once, when it becomes ready; later changes to the props
  // never overwrite what was typed.
  let filled = false;
  $effect(() => {
    if (!ready || filled) return;
    filled = true;
    value = initial;
    field?.focus();
  });

  // A form with no fields only asks to be confirmed, and starts on Cancel so that Enter cannot
  // confirm. With fields, typing starts in the first one.
  $effect(() => {
    if (model === undefined) return;
    if (model.fields.length === 0) cancel?.focus();
    else form?.querySelector<HTMLElement>(".fields input, .fields select")?.focus();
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

  function current(): FormModel {
    return { fields: $state.snapshot(fields), values: $state.snapshot(values) };
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (!canSubmit) return;
    if (model === undefined) {
      onsubmit?.(value);
      return;
    }
    const typed = current();
    problem = formProblem(typed);
    if (problem === null) onfields?.(typed);
  }

  function setValue(index: number, next: FormValue): void {
    values[index] = next;
    problem = null;
  }

  function choose(index: number, next: string): void {
    setValue(index, next);
    const replaced = onselect?.(current(), index);
    if (replaced) {
      fields = replaced.fields;
      values = replaced.values;
    }
  }

  const inputId = (index: number): string => `${fieldId}-${String(index)}`;

  function textOf(index: number): string {
    const held = values[index];
    return typeof held === "string" ? held : "";
  }
</script>

<dialog data-owns-focus aria-labelledby={titleId} {@attach modal} {onclose}>
  <form class="body" bind:this={form} novalidate onsubmit={submit}>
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
    {#if model === undefined}
      <label for={fieldId}>{label}</label>
      <textarea
        id={fieldId}
        bind:this={field}
        bind:value
        {maxlength}
        rows="6"
        disabled={!ready}
        autocomplete="off"></textarea>
    {:else}
      <div class="fields">
        {#each fields as spec, index (index)}
          {#if spec.type === "bool"}
            <label class="check">
              <input
                type="checkbox"
                checked={values[index] === true}
                onchange={(event) => {
                  setValue(index, event.currentTarget.checked);
                }}
              />
              {spec.label}
            </label>
          {:else}
            <label for={inputId(index)}>{spec.label}</label>
            {#if spec.type === "exit"}
              <select
                id={inputId(index)}
                value={textOf(index)}
                onchange={(event) => {
                  choose(index, event.currentTarget.value);
                }}
              >
                {#each spec.choices ?? [] as choice, position (position)}
                  <option value={choice}>{choice}</option>
                {/each}
              </select>
            {:else}
              <input
                id={inputId(index)}
                type="text"
                inputmode={spec.type === "int" ? "numeric" : "text"}
                autocomplete="off"
                aria-required={spec.required}
                value={textOf(index)}
                oninput={(event) => {
                  setValue(index, event.currentTarget.value);
                }}
              />
            {/if}
          {/if}
        {/each}
      </div>
    {/if}
    {#if hint !== ""}
      <p class="note">{hint}</p>
    {/if}
    {#if shown !== null}
      <p class="error" role="alert">{shown}</p>
    {/if}
    <div class="actions">
      <button type="submit" disabled={!canSubmit}>{submitLabel}</button>
      <button
        type="button"
        bind:this={cancel}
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
  textarea,
  input[type="text"],
  select {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.25rem;
  }
  textarea {
    resize: vertical;
  }
  textarea:disabled {
    opacity: 0.6;
  }
  .fields {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .check {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  p {
    margin: 0;
  }
  .note {
    color: #c9c9c9;
    overflow-wrap: anywhere;
  }
  .error {
    color: #ff9a9a;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }
</style>
