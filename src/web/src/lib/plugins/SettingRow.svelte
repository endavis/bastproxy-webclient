<script lang="ts">
  import { codeColour, nearestCode } from "./colourCode";
  import { isModified, settingText, type PluginSetting } from "./plugins";

  let {
    setting,
    value,
    disabled = false,
    apply,
  }: {
    setting: PluginSetting;
    /** The setting's current value: the live one from the proxy's topic when it has one. */
    value: unknown;
    /** True in a view-only session: nothing can be changed. */
    disabled?: boolean;
    /**
     * Send a change to the proxy; resolves with the proxy's message, or rejects with the text to
     * show when the proxy refuses.
     */
    apply: (change: { value: string } | { default: true }) => Promise<string>;
  } = $props();

  const id = $props.id();
  const inputId = `setting-${id}`;
  const helpId = `setting-help-${id}`;

  /**
   * How long the check mark and the proxy's message show after it took a change. The message
   * fades out at the end of this time: `.saved-message` below delays its fade by 1.1 s and runs it
   * for 0.4 s, so keep the three in step.
   */
  const FLASH_MS = 1500;

  const isBool = $derived(setting.type === "bool" || typeof value === "boolean");
  const isNumber = $derived(
    !isBool && (setting.type === "int" || setting.type === "float" || typeof value === "number"),
  );
  const isColour = $derived(setting.type === "color");
  const isStructured = $derived(typeof value === "object" && value !== null);
  const locked = $derived(disabled || setting.readonly);
  const modified = $derived(isModified(setting, value));

  // What the user typed and has not sent yet; null follows the setting's value.
  let draft: string | null = $state(null);
  // The draft the proxy refused: it is not sent again until it changes.
  let refused: string | null = $state(null);
  let busy = $state(false);
  let error: string | null = $state(null);
  let status: string | null = $state(null);
  let flashing = $state(false);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  const shown = $derived(draft ?? settingText(value));

  const swatch = $derived.by(() => {
    const code = codeColour(shown);
    if (code !== null) return code;
    return /^#[0-9a-fA-F]{6}$/.test(shown) ? shown.toLowerCase() : "#000000";
  });

  $effect(() => () => {
    clearTimeout(flashTimer);
  });

  async function send(change: { value: string } | { default: true }): Promise<void> {
    busy = true;
    error = null;
    status = null;
    const sent = "value" in change ? change.value : null;
    try {
      status = await apply(change);
      draft = null;
      refused = null;
      flashing = true;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        flashing = false;
      }, FLASH_MS);
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure);
      refused = sent;
    } finally {
      busy = false;
    }
  }

  /** Send the typed draft, unless it is the value already, or the one the proxy just refused. */
  function commit(): void {
    if (locked || busy || draft === null) return;
    if (draft === settingText(value)) {
      draft = null;
      return;
    }
    if (draft === refused) return;
    void send({ value: draft });
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape" && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      draft = null;
      refused = null;
      error = null;
    }
  }
</script>

<li class={["setting", { modified }]}>
  <div class="line">
    {#if setting.secret}
      <span class="name">{setting.name}</span>
    {:else}
      <label for={inputId}>{setting.name}</label>
    {/if}
    {#if modified}
      <span class="marker" title="Changed from the default">modified</span>
    {/if}
    <span class="type">{setting.type}</span>
  </div>
  {#if setting.secret}
    <p class="note field">not viewable</p>
  {:else if isBool}
    <span class="field">
      <input
        id={inputId}
        type="checkbox"
        checked={value === true}
        disabled={locked || busy}
        aria-describedby={setting.help === "" ? undefined : helpId}
        onchange={(event) => {
          void send({ value: String(event.currentTarget.checked) });
        }}
      />
    </span>
  {:else if isStructured}
    <span class="field">
      <input
        id={inputId}
        type="text"
        value={shown}
        readonly
        aria-describedby={setting.help === "" ? undefined : helpId}
      />
      <span class="note">
        a {Array.isArray(value) ? "list" : "table"}; change it with the set command
      </span>
    </span>
  {:else}
    <span class="field">
      <input
        id={inputId}
        type={isNumber ? "number" : "text"}
        step={setting.type === "int" ? "1" : isNumber ? "any" : undefined}
        value={shown}
        disabled={locked}
        autocomplete="off"
        aria-describedby={setting.help === "" ? undefined : helpId}
        oninput={(event) => {
          draft = event.currentTarget.value;
        }}
        {onkeydown}
        onblur={commit}
      />
      {#if isColour}
        <input
          class="swatch"
          type="color"
          value={swatch}
          disabled={locked || busy}
          aria-label="Pick a colour for {setting.name}"
          onchange={(event) => {
            void send({ value: nearestCode(event.currentTarget.value) });
          }}
        />
      {/if}
      <span class={["check", { shown: flashing }]} aria-hidden="true">✓</span>
    </span>
  {/if}
  <span class="actions">
    {#if modified && !setting.secret}
      <span class="default" title="The default">default {settingText(setting.default)}</span>
      <button
        type="button"
        aria-label="Restore default of {setting.name}"
        disabled={locked || busy}
        onclick={() => {
          void send({ default: true });
        }}
      >
        Restore
      </button>
    {/if}
  </span>
  {#if setting.help !== ""}
    <p class="help" id={helpId}>{setting.help}</p>
  {/if}
  {#if error !== null}
    <p class="error" role="alert">{error}</p>
  {:else if flashing && status !== null && status !== ""}
    <!-- Shown with the check mark and gone when the flash ends; the refusal above stays. -->
    <p class="note saved-message" role="status">{status}</p>
  {/if}
</li>

<style>
  .setting {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.5rem;
    padding: 0.375rem 0.5rem 0.375rem 0.375rem;
    margin-bottom: 0.25rem;
    border-bottom: 1px solid var(--plugin-rule, #4d4d4d);
    border-left: 3px solid transparent;
  }
  .setting:nth-child(even) {
    background: var(--plugin-stripe, #262626);
  }
  .setting.modified {
    border-left-color: var(--plugin-default, #e0b252);
  }
  .line {
    flex: 0 1 9rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    align-items: baseline;
  }
  label,
  .name {
    color: var(--plugin-name, var(--window-link, #8fb4ff));
  }
  .type {
    font-size: 0.8em;
    color: var(--plugin-type, #c3a6ff);
  }
  .marker {
    font-size: 0.8em;
    color: var(--plugin-default, #e0b252);
  }
  .field {
    flex: 1 1 8rem;
    display: flex;
    gap: 0.25rem;
    align-items: center;
    min-width: 0;
  }
  .field input[type="text"],
  .field input[type="number"] {
    flex: 1;
    min-width: 0;
  }
  .actions {
    margin-left: auto;
    display: flex;
    gap: 0.5rem;
    align-items: center;
    justify-content: flex-end;
  }
  .default {
    font-size: 0.8em;
    color: var(--plugin-default, #e0b252);
    overflow-wrap: anywhere;
  }
  .help,
  .note,
  .error {
    flex-basis: 100%;
    margin: 0;
  }
  .help,
  .note {
    font-size: 0.85em;
    color: var(--plugin-help, #c9c9c9);
  }
  .field .note {
    flex-basis: auto;
  }
  .error {
    color: var(--plugin-error, #ff9a9a);
  }
  .saved-message {
    animation: fade-out 0.4s ease-in 1.1s forwards;
  }
  @keyframes fade-out {
    to {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    /* No fade: the message is removed at the end of the flash all the same. */
    .saved-message {
      animation: none;
    }
  }
  .check {
    visibility: hidden;
    color: var(--plugin-saved, #8fd18f);
  }
  .check.shown {
    visibility: visible;
  }
  input[type="text"],
  input[type="number"] {
    font: inherit;
    color: var(--plugin-value, var(--window-text, #e5e5e5));
    background: #000;
    border: 1px solid #888;
    padding: 0.0625rem 0.25rem;
  }
  .swatch {
    width: 2rem;
    height: 1.5rem;
    padding: 0;
    border: 1px solid #888;
    background: transparent;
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
  /* A disabled control (a view-only session, a readonly setting) reads as inactive. */
  input:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    background: #1a1a1a;
    border-style: dashed;
    border-color: #666;
  }
</style>
