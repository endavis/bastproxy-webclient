<script lang="ts">
  import { BOX, drawLocalMap, viewBox, type LocalMapData } from "./localMap";

  let { map }: { map: LocalMapData } = $props();

  let box: HTMLDivElement | undefined = $state();
  let width = $state(0);
  let height = $state(0);

  const drawn = $derived(drawLocalMap(map));
  const half = BOX / 2;

  function measure(): void {
    if (!box) return;
    width = box.clientWidth;
    height = box.clientHeight;
  }

  // A resize shows more or fewer rooms; the viewBox keeps the current room at the centre.
  $effect(() => {
    if (!box) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  });
</script>

<div class="map" bind:this={box}>
  <svg viewBox={viewBox(width, height)} role="img" aria-label="Local map">
    {#each drawn.links as line, index (index)}
      <line class={line.cls} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
    {/each}
    {#each drawn.stubs as line, index (index)}
      <line class={line.cls} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
    {/each}
    {#each drawn.marks as mark, index (index)}
      {#if mark.text === ""}
        <circle class={mark.cls} cx={mark.x} cy={mark.y} r="3" />
      {:else}
        <text class={mark.cls} x={mark.x} y={mark.y}>{mark.text}</text>
      {/if}
    {/each}
    {#each drawn.rooms as room (room.uid)}
      <g class={room.classes === "" ? "room" : `room ${room.classes}`}>
        <title>{room.tip}</title>
        <rect x={room.x} y={room.y} width={BOX} height={BOX} fill={room.fill} />
        <text class="uid" x={room.cx} y={room.cy - 2} fill={room.ink}>{room.number}</text>
        {#if room.markers !== ""}
          <text class="markers" x={room.cx} y={room.cy + 10} fill={room.ink}>{room.markers}</text>
        {/if}
        {#if room.name !== ""}
          <text class="name" x={room.cx} y={room.cy + half + 13}>{room.name}</text>
        {/if}
      </g>
    {/each}
  </svg>
</div>

<style>
  .map {
    width: 100%;
    height: 100%;
    min-height: 8rem;
    overflow: hidden;
    background: #000;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .room rect {
    stroke: #888;
    stroke-width: 1.5;
  }
  .room.norecall rect {
    stroke: #c33;
  }
  .room.unexplored rect {
    stroke: #e90;
  }
  .room.noportal rect {
    stroke-dasharray: 4 2;
  }
  .room.current rect {
    stroke: #fff;
    stroke-width: 3;
  }
  .room text {
    font: 10px monospace;
    text-anchor: middle;
  }
  .room text.name {
    fill: #ccc;
    paint-order: stroke;
    stroke: #000;
    stroke-width: 3;
  }
  .link {
    stroke: #888;
    stroke-width: 1.5;
  }
  .leaves {
    stroke: #6cf;
    stroke-width: 1.5;
    fill: none;
  }
  circle.leaves {
    fill: #6cf;
  }
  .unexplored-stub {
    stroke: #e90;
    stroke-width: 1.5;
    stroke-dasharray: 3 2;
  }
  .updown {
    fill: #6cf;
    font: 11px monospace;
  }
  .updown.unexplored {
    fill: #e90;
  }
</style>
