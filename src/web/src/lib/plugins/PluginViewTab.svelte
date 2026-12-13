<script lang="ts">
  import { tick } from "svelte";

  import type { Reply } from "../protocol/types";
  import { focusInput } from "../terminal/focus";
  import { callLink } from "../view/links";
  import { showLinkResult } from "../view/linkResult";
  import type { ViewLink, ViewNode } from "../view/model";
  import { promptLink } from "../view/prompt";
  import ViewNodes from "../view/ViewNodes.svelte";

  let {
    nodes,
    call,
  }: {
    nodes: readonly ViewNode[];
    /** Runs a link's command; without it a link says it needs a connection. */
    call?: ((command: string, args?: string | string[] | null) => Promise<Reply>) | undefined;
  } = $props();

  async function onlink(link: ViewLink): Promise<void> {
    const ready = await promptLink(link);
    if (ready === null) return;
    showLinkResult(await callLink(call, ready));
    await tick();
    focusInput();
  }
</script>

<ViewNodes
  {nodes}
  onlink={(link) => {
    void onlink(link);
  }}
/>
