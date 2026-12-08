<script lang="ts">
  import { settingText, type PluginSetting } from "./plugins";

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

  const isBool = $derived(setting.type === "bool" || typeof value === "boolean");
  const isNumber = $derived(
    !isBool && (setting.type === "int" || setting.type === "float" || typeof value === "number"),
  );
  const isStructured = $derived(typeof value === "object" && value !== null);
  const locked = $derived(disabled || setting.readonly);
  const atDefault = $derived(settingText(value) === settingText(setting.default));

  // What the user typed and has not sent yet; null follows the setting's value.
  let draft: string | null = $state(null);
  let busy = $state(false);
  let error: string | null = $state(null);
  let status: string | null = $state(null);
  const shown = $derived(draft ?? settingText(value));

  async function send(change: { value: string } | { default: true }): Promise<void> {
    busy = true;
    error = null;
    status = null;
    try {
      status = await apply(change);
      draft = null;
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure);
    } finally {
      busy = false;
    }
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (locked || busy) return;
    void send({ value: shown });
  }
</script>

<li class="setting">
  <div class="line">
    {#if setting.secret}
      <span class="name">{setting.name}</span>
    {:else}
      <label for={inputId}>{setting.name}</label>
    {/if}
    <span class="type">{setting.type}</span>
  </div>
  {#if setting.help !== ""}
    <p class="help" id={helpId}>{setting.help}</p>
  {/if}
  {#if setting.secret}
    <p class="note">not viewable</p>
  {:else if isBool}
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
  {:else if isStructured}
    <input
      id={inputId}
      type="text"
      value={shown}
      readonly
      aria-describedby={setting.help === "" ? undefined : helpId}
    />
    <p class="note">
      This value is a {Array.isArray(value) ? "list" : "table"}; change it with the set command.
    </p>
  {:else}
    <form onsubmit={submit}>
      <input
        id={inputId}
        type={isNumber ? "number" : "text"}
        step={setting.type === "int" ? "1" : isNumber ? "any" : undefined}
        value={shown}
        disabled={locked || busy}
        autocomplete="off"
        aria-describedby={setting.help === "" ? undefined : helpId}
        oninput={(event) => {
          draft = event.currentTarget.value;
        }}
      />
      <button type="submit" disabled={locked || busy || draft === null}>Set</button>
    </form>
  {/if}
  {#if !setting.secret}
    <button
      type="button"
      class="restore"
      aria-label="Restore default of {setting.name}"
      disabled={locked || busy || atDefault}
      onclick={() => {
        void send({ default: true });
      }}
    >
      Restore default
    </button>
  {/if}
  {#if error !== null}
    <p class="error" role="alert">{error}</p>
  {:else if status !== null && status !== ""}
    <p class="note" role="status">{status}</p>
  {/if}
</li>

<style>
  .setting {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.5rem;
    padding: 0.25rem 0;
    border-bottom: 1px solid #3a4560;
  }
  .line {
    display: flex;
    gap: 0.5rem;
    min-width: 10rem;
  }
  .type {
    color: #c9c9c9;
  }
  .help,
  .note,
  .error {
    flex-basis: 100%;
    margin: 0;
  }
  .help,
  .note {
    color: #c9c9c9;
  }
  .error {
    color: #ff9a9a;
  }
  form {
    display: flex;
    gap: 0.25rem;
  }
  input[type="text"],
  input[type="number"] {
    font: inherit;
    color: inherit;
    background: #000;
    border: 1px solid #888;
    padding: 0.125rem 0.25rem;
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
