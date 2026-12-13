<script lang="ts">
  import { tick } from "svelte";

  import { focusInput } from "../terminal/focus";
  import PromptDialog from "./PromptDialog.svelte";
  import { onPromptRequest, type PromptRequest } from "./prompt";

  // The one place a prompt shows: a view link, a menu item or an output link asks, and the
  // dialog settles the request with the typed values or null; unmounting settles a pending one.
  let request = $state<PromptRequest | null>(null);

  $effect(() =>
    onPromptRequest((next) => {
      request = next;
    }),
  );

  async function finish(values: string[] | null): Promise<void> {
    const done = request;
    request = null;
    done?.settle(values);
    // The dialog is gone; keep the keyboard on the input line, as a link click does.
    await tick();
    focusInput();
  }
</script>

{#if request !== null}
  {#key request}
    <PromptDialog
      title={request.title}
      hint={request.hint}
      fields={request.fields}
      tab={request.tab}
      onsubmit={(values: string[]) => {
        void finish(values);
      }}
      oncancel={() => {
        void finish(null);
      }}
    />
  {/key}
{/if}
