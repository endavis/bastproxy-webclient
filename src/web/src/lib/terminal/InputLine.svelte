<script lang="ts">
  import { NOT_SENT_TEXT } from "../protocol/connection";
  import { noteInputSent } from "./activity";
  import { keepFocus } from "./focus";
  import { onInsertText } from "./insert";
  import { applyFont } from "../windows/font";
  import { createHistory } from "./history";

  let {
    send,
    viewOnly = false,
    fontFamily,
    fontSize,
  }: {
    send: (text: string) => boolean | Promise<boolean>;
    viewOnly?: boolean;
    /** A font family id from the fixed list; without one the stylesheet's applies. */
    fontFamily?: string;
    /** The font size in percent of 14px; without one the stylesheet's applies. */
    fontSize?: number;
  } = $props();
  let field: HTMLInputElement | undefined = $state();

  $effect(() => {
    if (field) applyFont(field, fontFamily, fontSize);
  });

  // Text another part of the page puts here (the Plugin window's Insert) replaces what was typed.
  $effect(() =>
    onInsertText((inserted) => {
      text = inserted;
      field?.focus();
    }),
  );

  const history = createHistory();
  let text = $state("");
  let notSent = $state(false);

  /** The text of a line held for a probe, until it is sent or refused. */
  let waiting: string | null = null;

  /** A line was sent or refused: clear the field only when it still holds what was sent. */
  function finish(line: string, sent: boolean): void {
    if (!sent) {
      notSent = true;
      return;
    }
    history.add(line);
    noteInputSent();
    notSent = false;
    if (text === line) text = "";
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      const line = text;
      // The same text pressed again while it waits for a probe is not sent twice.
      if (waiting === line) return;
      const result = send(line);
      if (typeof result === "boolean") {
        finish(line, result);
        return;
      }
      // Held for a probe of the link: the field keeps its text until the line is really sent.
      waiting = line;
      void result.then((sent) => {
        if (waiting === line) waiting = null;
        finish(line, sent);
      });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const earlier = history.older(text);
      if (earlier !== null) text = earlier;
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const later = history.newer();
      if (later !== null) text = later;
    }
  }
</script>

<div class="input-line">
  <label for="mud-input">Command</label>
  <input
    id="mud-input"
    type="text"
    autocomplete="off"
    spellcheck="false"
    disabled={viewOnly}
    bind:value={text}
    bind:this={field}
    {onkeydown}
    oninput={() => {
      notSent = false;
    }}
    {@attach keepFocus}
  />
  {#if viewOnly}
    <p role="status">This session is view only: it can watch but not send.</p>
  {:else if notSent}
    <p role="status">{NOT_SENT_TEXT}</p>
  {/if}
</div>

<style>
  .input-line {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.5rem;
    align-items: center;
    padding: 0.25rem 0.5rem;
    /* The input's percent size is of this. */
    font-size: 14px;
  }
  label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  input {
    flex: 1;
    min-width: 0;
    font-family: var(--font-content);
    font-size: 14px;
  }
  p {
    margin: 0;
    font-size: 1rem;
    flex-basis: 100%;
  }
</style>
