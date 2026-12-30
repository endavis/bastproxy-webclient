<script lang="ts">
  import {
    buildCommand,
    isMulti,
    isSwitch,
    missingRequired,
    type ArgumentValues,
  } from "./commandLine";
  import { settingText, type PluginArgument, type PluginCommand } from "./plugins";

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
    {#if command.arguments.length > 0}
      <div class="arguments">
        {#each command.arguments as argument, index (index)}
          {const fieldId = $derived(`arg-${id}-${String(index)}`)}
          {const helpId = $derived(`arg-help-${id}-${String(index)}`)}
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
    <details class="more" data-owns-focus>
      <summary>Help</summary>
      {#if command.description !== ""}
        <p class="help">{command.description}</p>
      {/if}
      {#if command.arguments.length === 0}
        <p class="help">This command takes no arguments.</p>
      {:else}
        <ul class="argdoc">
          {#each command.arguments as argument, index (index)}
            <li>
              <span class="argname">{argument.name}</span>
              {#if argument.flags.length > 0}
                <code class="flags">{argument.flags.join(", ")}</code>
              {/if}
              <span class="required-text">{argument.required ? "required" : "optional"}</span>
              {#if argument.help !== ""}<span class="help">{argument.help}</span>{/if}
              {#if argument.default !== null && argument.default !== ""}
                <span class="help">default: {settingText(argument.default)}</span>
              {/if}
              {#if argument.choices !== null}
                <span class="help">choices: {argument.choices.join(", ")}</span>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </details>
  </form>
</li>

<style>
  .command {
    padding: 0.375rem 0.5rem;
    margin-bottom: 0.25rem;
    border-bottom: 1px solid var(--plugin-rule, #4d4d4d);
  }
  .command:nth-child(even) {
    background: var(--plugin-stripe, #262626);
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
  .more {
    margin-top: 0.125rem;
  }
  summary {
    cursor: pointer;
    font-size: 0.85em;
    color: var(--plugin-help, #c9c9c9);
  }
  .argdoc {
    margin: 0.125rem 0 0;
    padding-left: 1rem;
    list-style: none;
  }
  .argdoc li {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    font-size: 0.85em;
  }
  .argname,
  .flags {
    color: var(--plugin-argument, #8fd18f);
  }
  .required-text {
    color: var(--plugin-argument, #8fd18f);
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
