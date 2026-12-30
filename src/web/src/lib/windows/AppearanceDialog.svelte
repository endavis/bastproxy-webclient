<script lang="ts">
  import { tick } from "svelte";
  import type { Attachment } from "svelte/attachments";

  import { ownAppearance, type Appearance } from "./appearance";
  import {
    COLOR_PARTS,
    defaultColor,
    isTransparency,
    parseColors,
    type ColorPart,
    type Transparency,
  } from "./colors";
  import { FONT_CHOICES, FONT_SIZES, type WindowFont } from "./font";

  /** One thing the dialog edits: the global defaults, the main output or one window. */
  interface AppearanceScope {
    id: string;
    label: string;
    kind: "global" | "output" | "window";
    /** The colour parts the window draws now; only these show for a window. */
    drawn?: ReadonlySet<ColorPart>;
  }

  let {
    scopes,
    scope: initial,
    defaults,
    outputFont,
    windows,
    onchange,
    onclear,
    onclose,
  }: {
    scopes: readonly AppearanceScope[];
    /** The id of the scope the dialog opens on. */
    scope: string;
    /** The global defaults now. */
    defaults: Appearance;
    /** The main output's font now. */
    outputFont: WindowFont;
    /** Each window's own appearance by topic; the scope id is `window:<topic>`. */
    windows: Readonly<Record<string, Appearance>>;
    /** A scope's whole appearance changed; every edit applies at once (the live preview). */
    onchange: (scopeId: string, next: Appearance) => void;
    /** Every window's own appearance and the main output's font were cleared (Global only). */
    onclear: () => void;
    /** The dialog closed; `kept` is true only for OK. */
    onclose: (kept: boolean) => void;
  } = $props();

  const id = $props.id();
  const titleId = `appearance-title-${id}`;
  const scopeId = `appearance-scope-${id}`;
  const typeId = `appearance-type-${id}`;
  const sizeId = `appearance-size-${id}`;
  const fadeId = `appearance-fade-${id}`;

  // The dialog opens on `initial`; later changes to the prop do not move the user.
  // svelte-ignore state_referenced_locally
  let selected = $state(initial);
  let kept = false;
  // The inline "clear all window overrides" confirmation is showing.
  let confirming = $state(false);
  let clearButton: HTMLButtonElement | undefined = $state();
  let cancelClear: HTMLButtonElement | undefined = $state();
  const confirmTitleId = `appearance-confirm-title-${id}`;
  const confirmTextId = `appearance-confirm-text-${id}`;

  const current = $derived(scopes.find((entry) => entry.id === selected) ?? scopes[0]);
  const kind = $derived(current?.kind ?? "global");
  const isWindow = $derived(kind === "window");
  const value: Appearance = $derived.by(() => {
    if (current === undefined) return {};
    if (current.kind === "global") return defaults;
    if (current.kind === "output") return ownAppearance(outputFont);
    return windows[current.id.slice("window:".length)] ?? {};
  });
  const parts = $derived(
    kind === "global"
      ? COLOR_PARTS
      : kind === "window"
        ? COLOR_PARTS.filter((part) => current?.drawn?.has(part.id) === true)
        : [],
  );
  const sizes = $derived(
    value.fontSize === undefined || FONT_SIZES.includes(value.fontSize)
      ? FONT_SIZES
      : [...FONT_SIZES, value.fontSize].sort((a, b) => a - b),
  );
  const fades: readonly Transparency[] = [10, 25, 50, 75];

  function emit(change: Partial<Appearance>): void {
    if (current === undefined) return;
    onchange(current.id, ownAppearance({ ...value, ...change }));
  }

  /** The colour a part shows: its own, else the global one (windows only), else the default. */
  function shown(part: ColorPart): string {
    return (
      value.colors?.[part] ?? (isWindow ? defaults.colors?.[part] : undefined) ?? defaultColor(part)
    );
  }

  function setColor(part: ColorPart, colour: string): void {
    emit({ colors: { ...value.colors, [part]: colour } });
  }

  function clearColor(part: ColorPart): void {
    const rest = Object.entries(value.colors ?? {}).filter(([name]) => name !== part);
    emit({ colors: parseColors(Object.fromEntries(rest)) });
  }

  function pickFade(text: string): void {
    const number = text === "" ? undefined : Number(text);
    emit({ transparency: isTransparency(number) ? number : undefined });
  }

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

  async function askClear(): Promise<void> {
    confirming = true;
    await tick();
    cancelClear?.focus();
  }

  async function dismissClear(): Promise<void> {
    confirming = false;
    await tick();
    clearButton?.focus();
  }

  async function confirmClear(): Promise<void> {
    onclear();
    await dismissClear();
  }

  function close(event: Event & { currentTarget: HTMLElement }): void {
    event.currentTarget.closest("dialog")?.close();
  }
</script>

<dialog
  data-owns-focus
  aria-labelledby={titleId}
  {@attach modal}
  oncancel={(event) => {
    // Escape while the confirmation shows dismisses only the confirmation.
    if (confirming) {
      event.preventDefault();
      void dismissClear();
    }
  }}
  onclose={() => {
    onclose(kept);
  }}
>
  <div class="body">
    <div class="head">
      <h2 id={titleId}>Appearance</h2>
      <button type="button" aria-label="Close" onclick={close}>×</button>
    </div>

    <label for={scopeId}>Scope</label>
    <!-- svelte-ignore a11y_autofocus -->
    <select
      id={scopeId}
      autofocus
      value={current?.id}
      onchange={(event) => {
        selected = event.currentTarget.value;
      }}
    >
      {#each scopes as entry (entry.id)}
        <option value={entry.id}>{entry.label}</option>
      {/each}
    </select>

    <label for={typeId}>Font type</label>
    <select
      id={typeId}
      value={value.fontFamily ?? ""}
      onchange={(event) => {
        const family = event.currentTarget.value;
        emit({ fontFamily: family === "" ? undefined : family });
      }}
    >
      <option value="">{isWindow ? "Use global" : "Default"}</option>
      {#each FONT_CHOICES as family (family.id)}
        <option value={family.id}>{family.label}</option>
      {/each}
    </select>

    <label for={sizeId}>Font size</label>
    <select
      id={sizeId}
      value={String(value.fontSize ?? "")}
      onchange={(event) => {
        const size = event.currentTarget.value;
        emit({ fontSize: size === "" ? undefined : Number(size) });
      }}
    >
      <option value="">{isWindow ? "Use global" : "Default (100%)"}</option>
      {#each sizes as size (size)}
        <option value={String(size)}>{size}%</option>
      {/each}
    </select>

    {#if parts.length > 0}
      <fieldset>
        <legend>Colours</legend>
        {#each parts as part (part.id)}
          {const own = $derived(value.colors?.[part.id] !== undefined)}
          {const inherited = $derived(
            isWindow && defaults.colors?.[part.id] !== undefined ? "global" : "default",
          )}
          <div class="row">
            <span class="name">{part.label}</span>
            {#if isWindow}
              <label class="inherit">
                <input
                  type="checkbox"
                  aria-label={`Use global ${part.label} colour`}
                  checked={!own}
                  onchange={(event) => {
                    if (event.currentTarget.checked) clearColor(part.id);
                    else setColor(part.id, shown(part.id));
                  }}
                />
                Use global
              </label>
            {/if}
            <input
              type="color"
              aria-label={`${part.label} colour`}
              value={shown(part.id)}
              oninput={(event) => {
                setColor(part.id, event.currentTarget.value);
              }}
            />
            <span class="hex">{shown(part.id)}{own ? "" : ` (${inherited})`}</span>
            {#if !isWindow}
              <button
                type="button"
                disabled={!own}
                onclick={() => {
                  clearColor(part.id);
                }}
              >
                Reset {part.label}
              </button>
            {/if}
          </div>
        {/each}
      </fieldset>
    {/if}

    {#if kind !== "output"}
      <label for={fadeId}>Transparency</label>
      <select
        id={fadeId}
        value={String(value.transparency ?? "")}
        onchange={(event) => {
          pickFade(event.currentTarget.value);
        }}
      >
        {#if isWindow}
          <option value="">Use global</option>
          <option value="0">Opaque</option>
        {:else}
          <option value="">Opaque</option>
        {/if}
        {#each fades as step (step)}
          <option value={String(step)}>{step}%</option>
        {/each}
      </select>
    {/if}

    {#if confirming}
      <div
        class="confirm"
        role="alertdialog"
        aria-labelledby={confirmTitleId}
        aria-describedby={confirmTextId}
      >
        <span>
          <strong id={confirmTitleId}>Clear all window overrides?</strong>
          <span id={confirmTextId}>
            Every window loses its own look and Main output its font. Global stays.
          </span>
        </span>
        <span class="buttons">
          <button
            type="button"
            bind:this={cancelClear}
            onclick={() => {
              void dismissClear();
            }}
          >
            Keep overrides
          </button>
          <button
            type="button"
            onclick={() => {
              void confirmClear();
            }}
          >
            Clear overrides
          </button>
        </span>
      </div>
    {:else}
      <div class="actions">
        {#if kind === "global"}
          <button
            type="button"
            class="clear"
            bind:this={clearButton}
            onclick={() => {
              void askClear();
            }}
          >
            Clear all window overrides
          </button>
        {/if}
        <button
          type="button"
          onclick={() => {
            if (current !== undefined) onchange(current.id, {});
          }}
        >
          {isWindow ? "Use global for this window" : "Reset"}
        </button>
        <button
          type="button"
          onclick={(event) => {
            kept = false;
            close(event);
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onclick={(event) => {
            kept = true;
            close(event);
          }}
        >
          OK
        </button>
      </div>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    /* The top layer already puts it above the windows; the z-index lets a tool that sorts by
       z-index (axe's colour-contrast check) see the same order. */
    z-index: 10;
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
    gap: 0.35rem;
    padding: 0.5rem 1rem 1rem;
    min-width: 20rem;
    max-height: 90vh;
    overflow: auto;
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
  select {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.25rem;
  }
  fieldset {
    margin: 0;
    border: 1px solid #888;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.1rem 0;
  }
  .name {
    min-width: 7rem;
  }
  .hex {
    color: #c9c9c9;
    font-family: var(--font-interface, monospace);
  }
  .clear {
    margin-right: auto;
  }
  .confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid #c9a227;
  }
  .buttons {
    display: flex;
    gap: 0.5rem;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }
</style>
