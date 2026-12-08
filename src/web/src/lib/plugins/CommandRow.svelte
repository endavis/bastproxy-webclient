<script lang="ts">
  import {
    buildCommand,
    isMulti,
    isSwitch,
    missingRequired,
    type ArgumentValues,
  } from "./commandLine";
  import type { PluginArgument, PluginCommand } from "./plugins";

  let {
    command,
    disabled = false,
    run,
    insert,
  }: {
    command: PluginCommand;
    /** True in a view-only session: Run does nothing. Insert stays, it only fills the input bar. */
    disabled?: boolean;
    run: (line: string) => void;
    insert: (line: string) => void;
  } = $props();

  const id = $props.id();

  let values: ArgumentValues = $state({});

  const line = $derived(buildCommand(command, values));
  const missing = $derived(missingRequired(command, values));
  const ready = $derived(!disabled && missing.length === 0);

  function set(name: string, value: string | boolean): void {
    values = { ...values, [name]: value };
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (ready) run(line);
  }

  function textOf(argument: PluginArgument): string {
    const value = values[argument.name];
    return typeof value === "string" ? value : "";
  }

  function hint(argument: PluginArgument): string {
    if (isMulti(argument)) return "separate with spaces";
    const given = argument.default;
    return typeof given === "string" || typeof given === "number" ? `default ${String(given)}` : "";
  }
</script>

<li class="command">
  <form onsubmit={submit}>
    <div class="head">
      <code class="name">{command.command}</code>
      <span class="buttons">
        <button type="submit" aria-label="Run {command.command}" disabled={!ready}>Run</button>
        <button
          type="button"
          aria-label="Insert {command.command}"
          onclick={() => {
            insert(line);
          }}
        >
          Insert
        </button>
      </span>
    </div>
    {#if command.shortHelp !== ""}
      <p class="help">{command.shortHelp}</p>
    {/if}
    {#if command.description !== "" && command.description !== command.shortHelp}
      <p class="help">{command.description}</p>
    {/if}
    {#if command.arguments.length > 0}
      <div class="arguments">
        {#each command.arguments as argument, index (index)}
          {@const fieldId = `arg-${id}-${String(index)}`}
          {@const helpId = `arg-help-${id}-${String(index)}`}
          <span class="label">
            <label for={fieldId}>{argument.name}</label>
            {#if argument.required && !isSwitch(argument)}
              <span class="required" title="Required" aria-hidden="true">*</span>
            {/if}
          </span>
          {#if isSwitch(argument)}
            <input
              id={fieldId}
              type="checkbox"
              checked={values[argument.name] === true}
              aria-describedby={argument.help === "" ? undefined : helpId}
              onchange={(event) => {
                set(argument.name, event.currentTarget.checked);
              }}
            />
          {:else if argument.choices !== null}
            <select
              id={fieldId}
              value={textOf(argument)}
              aria-required={argument.required}
              aria-describedby={argument.help === "" ? undefined : helpId}
              onchange={(event) => {
                set(argument.name, event.currentTarget.value);
              }}
            >
              <option value="">{argument.required ? "choose…" : "(none)"}</option>
              {#each argument.choices as choice (choice)}
                <option value={choice}>{choice}</option>
              {/each}
            </select>
          {:else}
            <input
              id={fieldId}
              type="text"
              autocomplete="off"
              spellcheck="false"
              placeholder={hint(argument)}
              value={textOf(argument)}
              aria-required={argument.required}
              aria-describedby={argument.help === "" ? undefined : helpId}
              oninput={(event) => {
                set(argument.name, event.currentTarget.value);
              }}
            />
          {/if}
          <span class="arghelp" id={helpId}>{argument.help}</span>
        {/each}
      </div>
    {/if}
  </form>
</li>

<style>
  .command {
    padding: 0.25rem;
    border-bottom: 1px solid var(--window-cell-border, #3a4560);
  }
  .head {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    justify-content: space-between;
  }
  .name {
    color: var(--plugin-name, var(--window-link, #8fb4ff));
  }
  .buttons {
    display: flex;
    gap: 0.25rem;
  }
  .help {
    margin: 0;
    font-size: 0.85em;
    color: var(--plugin-help, #c9c9c9);
  }
  .arguments {
    display: grid;
    grid-template-columns: auto minmax(8rem, 14rem) 1fr;
    gap: 0.125rem 0.5rem;
    align-items: center;
    margin-top: 0.125rem;
    padding-left: 0.5rem;
  }
  .required {
    color: var(--plugin-argument, #8fd18f);
  }
  .arghelp {
    font-size: 0.85em;
    color: var(--plugin-help, #c9c9c9);
  }
  label {
    color: var(--plugin-argument, #8fd18f);
  }
  input[type="text"],
  select {
    font: inherit;
    color: var(--plugin-value, var(--window-text, #e5e5e5));
    background: #000;
    border: 1px solid #888;
    padding: 0.0625rem 0.25rem;
    min-width: 0;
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
</style>
