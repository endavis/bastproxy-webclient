<script lang="ts">
  import { basicCode, colourName, COLOUR_NAMES, gridCode, swatch } from "./colourField";

  let {
    label,
    value = $bindable(),
    idBase,
    autofocus = false,
    onpick,
  }: {
    /** The field's label, which names the group. */
    label: string;
    /** The picked colour code, e.g. `@R` or `@x196`; a radio is checked only when it equals this exactly. */
    value: string;
    /** A prefix that makes the radio group names unique within the page. */
    idBase: string;
    /** Focus the checked colour when the picker appears. */
    autofocus?: boolean;
    /** Called with the code the user picks, by click or by the arrow keys. */
    onpick?: (code: string) => void;
  } = $props();

  const GRID_COLUMNS = 16;
  const GRID_SIZE = 256;
  const basics = COLOUR_NAMES.map((name, index) => ({ name, code: basicCode(index) }));
  const grid = Array.from({ length: GRID_SIZE }, (_, index) => ({
    name: `Colour ${String(index)}`,
    code: gridCode(index),
  }));
  const shown = $derived(colourName(value));
  const chip = $derived(swatch(value === "" ? "@k" : value));

  function pick(code: string): void {
    value = code;
    onpick?.(code);
  }

  /** Arrow up and down move a whole row of the grid, Home and End its ends; each picks the colour it lands on. */
  function onGridKey(event: KeyboardEvent): void {
    const current = event.currentTarget;
    if (!(current instanceof HTMLInputElement)) return;
    const at = Number(current.dataset["index"]);
    const moves: Record<string, number> = {
      ArrowUp: Math.max(at - GRID_COLUMNS, 0),
      ArrowDown: Math.min(at + GRID_COLUMNS, GRID_SIZE - 1),
      Home: 0,
      End: GRID_SIZE - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    current.parentElement
      ?.querySelector<HTMLInputElement>(`input[data-index="${String(next)}"]`)
      ?.focus();
    pick(gridCode(next));
  }
</script>

<fieldset class="colour">
  <legend>{label}</legend>
  <div class="preview">
    <span class="chip" style:background={chip.background}></span>
    <output>{shown === "" ? "No colour" : `${shown} (${value})`}</output>
  </div>
  <div class="basic" role="radiogroup" aria-label="Basic colours">
    {#each basics as colour, index (colour.code)}
      <!-- svelte-ignore a11y_autofocus -->
      <input
        type="radio"
        name={`${idBase}-basic`}
        aria-label={`${colour.name} (${colour.code})`}
        autofocus={autofocus && value === colour.code}
        checked={value === colour.code}
        style:background={swatch(colour.code).background}
        style:--mark={swatch(colour.code).color}
        data-index={index}
        onchange={() => {
          pick(colour.code);
        }}
      />
    {/each}
  </div>
  <div class="grid" role="radiogroup" aria-label="All 256 colours">
    {#each grid as colour, index (colour.code)}
      <!-- svelte-ignore a11y_autofocus -->
      <input
        type="radio"
        name={`${idBase}-grid`}
        onkeydown={onGridKey}
        aria-label={`${colour.name} (${colour.code})`}
        autofocus={autofocus && value === colour.code}
        checked={value === colour.code}
        style:background={swatch(colour.code).background}
        style:--mark={swatch(colour.code).color}
        data-index={index}
        onchange={() => {
          pick(colour.code);
        }}
      />
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0.25rem 0.5rem;
    border: 1px solid #888;
  }
  .preview {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.25rem;
  }
  .chip {
    width: 1.25rem;
    height: 1.25rem;
    border: 1px solid #888;
  }
  .basic,
  .grid {
    display: grid;
    grid-template-columns: repeat(16, 1.1rem);
    gap: 2px;
    margin-bottom: 0.25rem;
  }
  input[type="radio"] {
    appearance: none;
    box-sizing: border-box;
    width: 1.1rem;
    height: 1.1rem;
    margin: 0;
    padding: 0;
    border: 1px solid #888;
    cursor: pointer;
  }
  input[type="radio"]:checked {
    box-shadow: inset 0 0 0 3px var(--mark);
  }
  input[type="radio"]:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 1px;
  }
</style>
