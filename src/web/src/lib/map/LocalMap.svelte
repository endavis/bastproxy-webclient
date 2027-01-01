<script lang="ts">
  import { untrack } from "svelte";

  import { clock } from "../windows/clock";
  import { BOX, drawLocalMap, type LocalMapData } from "./localMap";
  import {
    anyInView,
    bringIntoView,
    DEFAULT_LEVEL,
    drawnWindow as windowOf,
    glideStep,
    isCentred,
    isMapZoom,
    MAX_LEVEL,
    MIN_LEVEL,
    NO_PAN,
    stepLevel,
    TEXT_LEVEL,
    viewBox,
    type Pan,
    type Size,
  } from "./panZoom";
  import { panGestures } from "./panGestures";
  import { pageVisits } from "./visits";

  let {
    map,
    selected = null,
    zoom,
    onzoom,
  }: {
    map: LocalMapData;
    /** The uid of the room the keyboard cursor is on, drawn with an outline. */
    selected?: string | null;
    /** The zoom level to start at and to follow when it changes; anything else is level 0. */
    zoom?: number;
    /** The level changed: the owner can keep it. */
    onzoom?: (level: number) => void;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let width = $state(0);
  let height = $state(0);
  // svelte-ignore state_referenced_locally
  let level = $state(isMapZoom(zoom) ? zoom : DEFAULT_LEVEL);
  /** How far the map was dragged from the character's room; never kept. */
  let pan = $state<Pan>(NO_PAN);
  let frame: number | null = null;
  let last = 0;

  // The clock thins the recent line as time passes, with no new message from the proxy.
  const drawn = $derived(drawLocalMap(map, pageVisits.recent($clock)));
  // The rooms are drawn once: zoom and pan only change this, so a wheel step costs no redraw.
  const frameBox = $derived(viewBox({ width, height }, level, pan));
  const size = $derived({ width, height });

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

  // The owner changed the level (a stored value arrived, or another window of the same map).
  $effect(() => {
    if (isMapZoom(zoom)) level = zoom;
  });

  function stopGlide(): void {
    if (frame !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
    frame = null;
  }

  $effect(() => stopGlide);

  function reducedMotion(): boolean {
    return (
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /** Bring the map back to the character's room: a glide, or a jump for reduced motion. */
  export function glideBack(): void {
    if (isCentred(pan)) return;
    if (reducedMotion() || typeof requestAnimationFrame !== "function") {
      stopGlide();
      pan = NO_PAN;
      return;
    }
    if (frame !== null) return;
    last = performance.now();
    const step = (now: number): void => {
      frame = null;
      pan = glideStep(pan, Math.max(0, now - last) / 1000);
      last = now;
      if (!isCentred(pan)) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  /** Center Map: jump to the character's room, keeping the zoom. */
  export function centre(): void {
    stopGlide();
    pan = NO_PAN;
  }

  /** True when the map was moved from the character's room. */
  export function isMoved(): boolean {
    return !isCentred(pan);
  }

  /** Zoom by whole steps, in when positive; the character's room stays where it is. */
  export function zoomBy(steps: number): void {
    const next = stepLevel(level, steps);
    if (next === level) return;
    level = next;
    pan = bringIntoView(drawn.rooms, size, next, pan);
    onzoom?.(next);
  }

  /** Move the map by pixels, keeping at least one whole room in view. */
  export function panBy(dx: number, dy: number): void {
    stopGlide();
    pan = bringIntoView(drawn.rooms, size, level, { x: pan.x + dx, y: pan.y + dy });
  }

  /** Move the map just enough that the room lies whole in the window. */
  export function reveal(uid: string): void {
    const room = drawn.rooms.find((candidate) => candidate.uid === uid);
    if (room === undefined) return;
    stopGlide();
    pan = bringIntoView([room], size, level, pan);
  }

  /**
   * The part of the drawing in the window: its size and the point at its centre. `unmeasured` is
   * the size to use while this map has not been measured itself.
   */
  export function drawnWindow(unmeasured?: Size): {
    width: number;
    height: number;
    x: number;
    y: number;
  } {
    const measured = width > 0 && height > 0;
    return windowOf(measured || unmeasured === undefined ? size : unmeasured, level, pan);
  }

  /** Drop a press that became something else, such as a long press that opened a menu. */
  export function cancelPress(): void {
    gestures.cancel();
  }

  const gestures = panGestures({
    onwheel: zoomBy,
    onpinch: zoomBy,
    ondrag: panBy,
    onbegin: stopGlide,
  });

  // A move to another area brings the map back, as a run start or an empty window does.
  let area: string | null = null;
  $effect(() => {
    const now = map.area?.uid ?? map.rooms.find((room) => room.uid === map.uid)?.area ?? "";
    if (area !== null && area !== now) untrack(glideBack);
    area = now;
  });

  // Nothing in view after an update, a zoom or a resize: the map comes back.
  $effect(() => {
    const rooms = drawn.rooms;
    const shown = { width, height };
    const at = level;
    const current = untrack(() => pan);
    if (shown.width > 0 && shown.height > 0 && !anyInView(rooms, shown, at, current)) {
      untrack(glideBack);
    }
  });
</script>

<div class="map" bind:this={box} {@attach gestures.attach}>
  {#if drawn.heading !== ""}
    <p class="heading">{drawn.heading}</p>
  {/if}
  <svg
    class={{ compact: level <= TEXT_LEVEL }}
    viewBox={frameBox}
    role="img"
    aria-label="Local map"
  >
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
  <div class="controls" data-map-controls>
    <button
      type="button"
      class="zoom"
      aria-label="Zoom in"
      disabled={level >= MAX_LEVEL}
      onclick={() => zoomBy(1)}
    >
      +
    </button>
    <button
      type="button"
      class="zoom"
      aria-label="Zoom out"
      disabled={level <= MIN_LEVEL}
      onclick={() => zoomBy(-1)}
    >
      -
    </button>
    {#if !isCentred(pan)}
      <button type="button" onclick={centre}>Center Map</button>
    {/if}
  </div>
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
  .controls {
    position: absolute;
    top: 1.5rem;
    right: 4px;
    display: flex;
    gap: 2px;
    /* The strip itself takes no click, so a button that is not shown never covers a room. */
    pointer-events: none;
  }
  .controls button {
    pointer-events: auto;
    min-width: 1.5rem;
    padding: 0 6px;
    font: 12px monospace;
    color: #ddd;
    background: #1a1a1a;
    border: 1px solid #888;
    cursor: pointer;
  }
  /* The zoom buttons show while the pointer is over the map or the focus is in it, and always on
     a screen with no hover. Until then they stay in the page for Tab and screen readers (no
     display:none or visibility:hidden), and take no click and cover no room. */
  .controls button.zoom {
    opacity: 0;
    pointer-events: none;
  }
  .map:hover button.zoom,
  .map:focus-within button.zoom,
  :global(.surface:focus-within) button.zoom,
  button.zoom:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }
  @media (hover: none) {
    .controls button.zoom {
      opacity: 1;
      pointer-events: auto;
    }
  }
  .controls button:disabled {
    color: #777;
    cursor: default;
  }
  /* The rooms' text is too small to read when the map is zoomed far out. */
  svg.compact .room text {
    display: none;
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
