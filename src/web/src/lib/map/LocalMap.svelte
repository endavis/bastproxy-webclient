<script lang="ts">
  import { clock } from "../windows/clock";
  import { BOX, drawLocalMap, viewBox, type LocalMapData } from "./localMap";
  import { pageVisits } from "./visits";

  let {
    map,
    selected = null,
  }: {
    map: LocalMapData;
    /** The uid of the room the keyboard cursor is on, drawn with an outline. */
    selected?: string | null;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let width = $state(0);
  let height = $state(0);

  // The clock thins the recent line as time passes, with no new message from the proxy.
  const drawn = $derived(drawLocalMap(map, pageVisits.recent($clock)));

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
  {#if drawn.heading !== ""}
    <p class="heading">{drawn.heading}</p>
  {/if}
  <svg viewBox={viewBox(width, height)} role="img" aria-label="Local map">
    {#each drawn.links as line, index (index)}
      <line class={line.cls} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
    {/each}
    {#each drawn.stubs as line, index (index)}
      <line class={line.cls} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
    {/each}
    {#each drawn.arrows as arrow, index (index)}
      <polygon class={arrow.cls} points={arrow.points} />
    {/each}
    {#each drawn.marks as mark, index (index)}
      {#if mark.text === ""}
        <circle class={mark.cls} cx={mark.x} cy={mark.y} r="3" />
      {:else}
        <text class={mark.cls} x={mark.x} y={mark.y}>{mark.text}</text>
      {/if}
    {/each}
    {#each drawn.rings as ring, index (index)}
      <rect
        class={ring.cls}
        data-uid={ring.uid}
        x={ring.x}
        y={ring.y}
        width={ring.size}
        height={ring.size}
        rx={ring.rx}
        stroke-width={ring.width}
      />
    {/each}
    {#each drawn.rooms as room (room.uid)}
      <g
        class={[
          room.classes === "" ? "room" : `room ${room.classes}`,
          { selected: room.uid === selected },
        ]}
        data-uid={room.uid}
      >
        <title>{room.tip}</title>
        <rect
          class={`frame-${room.frame}`}
          x={room.x}
          y={room.y}
          width={BOX}
          height={BOX}
          rx={room.rx}
          fill={room.fill}
        />
        <text class="uid" x={room.cx} y={room.cy - 2} fill={room.ink}>{room.number}</text>
        {#if room.markers !== ""}
          <text class="markers" x={room.cx} y={room.cy + 10} fill={room.ink}>{room.markers}</text>
        {/if}
        {#if room.name !== ""}
          <text class="name" x={room.cx} y={room.nameY}>{room.name}</text>
        {/if}
      </g>
    {/each}
  </svg>
  {#if drawn.detailed}
    <ul class="rooms-list">
      {#each drawn.rooms as room (room.uid)}
        <li>{room.line}</li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .map {
    position: relative;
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
  .heading {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    margin: 0;
    padding: 2px 6px;
    background: rgba(0, 0, 0, 0.7);
    color: #ccc;
    font: 11px monospace;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
  }
  /* The room list is for screen readers: present, but not seen. */
  .rooms-list {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .room rect {
    stroke: #888888;
    stroke-width: 1.5;
  }
  .room rect.frame-norecall {
    stroke: #aa66ff;
  }
  .room rect.frame-pk {
    stroke: #ff3333;
    stroke-width: 3;
  }
  .room rect.frame-unexplored {
    stroke: #e90;
  }
  .room rect.frame-current {
    stroke: #fff;
    stroke-width: 3;
  }
  .room.noportal rect {
    stroke-dasharray: 4 2;
  }
  .ring {
    fill: none;
  }
  .ring.pk {
    stroke: #ff3333;
  }
  .ring.norecall {
    stroke: #aa66ff;
  }
  .ring.note {
    stroke: #22a055;
  }
  .room.selected rect,
  .room.selected rect[class] {
    stroke: #fc0;
    stroke-width: 3;
    stroke-dasharray: 6 3;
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
    stroke: #888888;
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
  .misfit {
    stroke: #888888;
    stroke-width: 1.5;
    stroke-dasharray: 3 2;
  }
  .arrow {
    fill: #888888;
    stroke: none;
  }
  .arrow.leaves {
    fill: #6cf;
  }
  .updown {
    fill: #6cf;
    font: 11px monospace;
  }
  .updown.unexplored {
    fill: #e90;
  }
  /* A locked exit is red, whatever it is drawn as. */
  line.locked {
    stroke: #ff3333;
    stroke-width: 2;
  }
  line.link.recent {
    stroke-width: 4;
  }
  circle.locked,
  text.locked,
  .arrow.locked {
    fill: #ff3333;
  }
</style>
