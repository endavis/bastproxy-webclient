<script lang="ts">
  import { noteInputSent } from "./activity";
  import { keepFocus } from "./focus";
  import { createHistory } from "./history";

  let {
    send,
    viewOnly = false,
  }: {
    send: (text: string) => boolean;
    viewOnly?: boolean;
  } = $props();

  const history = createHistory();
  let text = $state("");
  let notSent = $state(false);

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      if (send(text)) {
        history.add(text);
        noteInputSent();
        text = "";
        notSent = false;
      } else {
        notSent = true;
      }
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
    {onkeydown}
    {@attach keepFocus}
  />
  {#if viewOnly}
    <p role="status">This session is view only: it can watch but not send.</p>
  {:else if notSent}
    <p role="status">Not sent: the connection is not open.</p>
  {/if}
</div>

<style>
  .input-line {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.5rem;
    align-items: center;
    padding: 0.25rem 0.5rem;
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
    flex-basis: 100%;
  }
</style>
