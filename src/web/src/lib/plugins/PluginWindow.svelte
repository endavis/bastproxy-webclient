<script lang="ts">
  import type { Reply } from "../protocol/types";
  import type { Appearance } from "../windows/appearance";
  import type { Rect } from "../windows/geometry";
  import WindowShell from "../windows/WindowShell.svelte";
  import PluginContent from "./PluginContent.svelte";
  import { getPlugin, type PluginState, type Requester } from "./plugins";

  interface Source extends Requester {
    send?(text: string): boolean;
    /** Runs a command as a link in an extra tab does. */
    call?(command: string, args?: string | string[] | null): Promise<Reply>;
  }

  let {
    plugin,
    source,
    snapshot,
    viewOnly = false,
    rect,
    shaded = false,
    activeTab = null,
    layer = undefined,
    defaults = {},
    onmove,
    onshade = () => undefined,
    ontab = () => undefined,
    onraise = undefined,
    onclose,
  }: {
    /** The id of the plugin, such as plugins.core.web. */
    plugin: string;
    source: Source;
    /** The plugins topic's latest snapshot; null before the first. */
    snapshot: PluginState | null;
    viewOnly?: boolean;
    rect: Rect;
    shaded?: boolean;
    activeTab?: string | null;
    layer?: number | undefined;
    defaults?: Appearance;
    onmove: (rect: Rect) => void;
    onshade?: (shaded: boolean) => void;
    ontab?: (name: string) => void;
    onraise?: (() => void) | undefined;
    onclose: () => void;
  } = $props();

  const title = $derived(`${getPlugin(snapshot, plugin)?.name ?? plugin} plugin`);
</script>

<WindowShell
  {title}
  name={`plugin:${plugin}`}
  {rect}
  {shaded}
  {activeTab}
  {layer}
  {defaults}
  {onraise}
  {onmove}
  {onshade}
  {ontab}
  {onclose}
>
  {#snippet children(tabs)}
    <PluginContent {plugin} {source} {snapshot} {viewOnly} {tabs} />
  {/snippet}
</WindowShell>
