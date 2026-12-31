<script lang="ts">
  import { tick, untrack } from "svelte";

  import { focusInput } from "../terminal/focus";

  import { isGroup, type MenuAction, type MenuItem } from "./items";
  import { NO_PLACEMENT, placeAtPoint, placeTopLevel, type Placement } from "./placement";

  let {
    label,
    items,
    name,
    title,
    align = "start",
    onopen,
    at,
    onclose,
  }: {
    label: string;
    items: readonly MenuItem[];
    /** Accessible name for the button when the label alone does not say what it opens. */
    name?: string;
    /** Tooltip for the button, for a label too short to say what it opens. */
    title?: string;
    /** Which edge of the button the list lines up with. */
    align?: "start" | "end";
    /** Called each time the menu opens, for items that need fresh data. */
    onopen?: () => void;
    /**
     * Open at this viewport point instead of under a button: there is no button, the list opens
     * when the menu mounts and `label` names the list. Whoever mounts the menu removes it.
     */
    at?: { x: number; y: number };
    /** Called once when the menu closes itself: Escape, a chosen item, or the focus leaving. */
    onclose?: (how: "escape" | "select" | "leave") => void;
  } = $props();

  const id = $props.id();
  const menuId = `menu-${id}`;
  const buttonId = `menu-button-${id}`;

  let open = $state(false);
  /** Where a point-anchored list sits once measured, so it stays inside the viewport. */
  let pointPlace: { left: number; top: number } | null = $state(null);
  let button: HTMLButtonElement | undefined = $state();
  let root: HTMLDivElement | undefined = $state();
  /** The open groups, one index per level: [2, 0] is the third entry's first group. */
  let path: number[] = $state([]);
  /** Lists (by id) that would run off the viewport and so open the other way. */
  let flips: Record<string, { x: boolean; y: boolean }> = $state({});

  /** Where the top-level list sits when its default placement would run off the viewport. */
  let topPlace: Placement = $state(NO_PLACEMENT);

  /** Move the focus back to the menu button (used when the menu closes with the keyboard). */
  export function focusButton(): void {
    button?.focus();
  }

  function listById(listId: string): HTMLUListElement | null {
    const found = root?.ownerDocument.getElementById(listId);
    return found instanceof HTMLUListElement ? found : null;
  }

  function entries(list: HTMLUListElement | null | undefined): HTMLButtonElement[] {
    if (!list) return [];
    const found: HTMLButtonElement[] = [];
    for (const li of list.children) {
      const entry = li.firstElementChild;
      if (entry instanceof HTMLButtonElement) found.push(entry);
    }
    return found;
  }

  /** Put a point-anchored list inside the viewport; its size is known once it is rendered. */
  function placePoint(): void {
    const top = listById(menuId);
    if (!top || !at) return;
    pointPlace = placeAtPoint(top.getBoundingClientRect(), at, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }

  async function show(which: "first" | "last"): Promise<void> {
    topPlace = NO_PLACEMENT;
    open = true;
    onopen?.();
    await tick();
    const top = listById(menuId);
    if (at) placePoint();
    else if (top && button) {
      topPlace = placeTopLevel(
        top.getBoundingClientRect(),
        button.getBoundingClientRect(),
        { width: window.innerWidth, height: window.innerHeight },
        align,
      );
    }
    const all = entries(top);
    (which === "first" ? all[0] : all[all.length - 1])?.focus();
  }

  function hide(how: "escape" | "select" | "leave"): void {
    const wasOpen = open;
    open = false;
    path = [];
    flips = {};
    topPlace = NO_PLACEMENT;
    pointPlace = null;
    // Taking the list out of the page can fire a focusout; only the first close is reported.
    if (wasOpen) onclose?.(how);
  }

  // A point-anchored menu opens as it mounts.
  $effect(() => {
    untrack(() => {
      if (at) void show("first");
    });
  });

  // More items make a taller list, which may no longer fit where it was put.
  $effect(() => {
    void items.length;
    if (!open || !at) return;
    void tick().then(() => {
      if (open) placePoint();
    });
  });

  function toggle(): void {
    if (open) {
      hide("select");
      focusInput();
    } else {
      void show("first");
    }
  }

  /** Open the group at `index` of the list at `depth`, closing whatever else was open below it. */
  async function openGroup(depth: number, index: number, listId: string): Promise<void> {
    const childId = `${listId}-${String(index)}`;
    // A list opens on the side its parent opened on, so it does not cover its parent's list.
    const leftward = flips[listId]?.x === true;
    flips[childId] = { x: leftward, y: false };
    path = [...path.slice(0, depth), index];
    await tick();
    const child = listById(childId);
    if (!child) return;
    const rect = child.getBoundingClientRect();
    flips[childId] = {
      x: leftward ? rect.left >= 0 : rect.right > window.innerWidth,
      y: rect.bottom > window.innerHeight,
    };
    entries(child)[0]?.focus();
  }

  /** Close the list at `depth` (> 0) and put the focus back on the group that opened it. */
  function closeGroup(depth: number, listId: string): void {
    root?.querySelector<HTMLElement>(`[aria-controls="${listId}"]`)?.focus();
    path = path.slice(0, depth - 1);
  }

  function onbuttonkeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      void show("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      void show("last");
    }
  }

  function onmenukeydown(event: KeyboardEvent, depth: number): void {
    const list = event.currentTarget;
    if (!(list instanceof HTMLUListElement)) return;
    // A key pressed inside a nested list is that list's to handle.
    if (!(event.target instanceof Element) || event.target.closest("ul") !== list) return;
    const all = entries(list);
    if (all.length === 0) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (depth > 0) closeGroup(depth, list.id);
        else {
          hide("escape");
          focusButton();
        }
      } else if (event.key === "Tab") {
        hide("leave");
      }
      return;
    }
    const at = all.findIndex((entry) => entry === document.activeElement);
    const current = all[at];
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = (at + 1) % all.length;
        break;
      case "ArrowUp":
        next = (at - 1 + all.length) % all.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = all.length - 1;
        break;
      case "ArrowRight":
      case "Enter":
      case " ":
        if (current?.getAttribute("aria-haspopup") === "menu") {
          event.preventDefault();
          event.stopPropagation();
          if (current.getAttribute("aria-disabled") !== "true") {
            void openGroup(depth, at, list.id);
          }
        }
        return;
      case "ArrowLeft":
        if (depth > 0) {
          event.preventDefault();
          event.stopPropagation();
          closeGroup(depth, list.id);
        }
        return;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        if (depth > 0) {
          closeGroup(depth, list.id);
        } else {
          hide("escape");
          focusButton();
        }
        return;
      case "Tab":
        hide("leave");
        return;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    // Moving off a group closes the submenu it had open.
    path = path.slice(0, depth);
    all[next]?.focus();
  }

  function onfocusout(event: FocusEvent): void {
    const target = event.relatedTarget;
    if (
      target instanceof Node &&
      event.currentTarget instanceof Node &&
      event.currentTarget.contains(target)
    ) {
      return;
    }
    hide("leave");
  }

  function activate(item: MenuAction): void {
    if (item.disabled) return;
    hide("select");
    item.select();
  }

  function clickGroup(depth: number, index: number, listId: string): void {
    if (path[depth] === index) path = path.slice(0, depth);
    else void openGroup(depth, index, listId);
  }
</script>

{#snippet menuList(entries: readonly MenuItem[], depth: number, listId: string, labelledBy: string)}
  <ul
    id={listId}
    role="menu"
    aria-labelledby={at && depth === 0 ? undefined : labelledBy}
    aria-label={at && depth === 0 ? label : undefined}
    class={{
      "flip-x": flips[listId]?.x,
      "flip-y": flips[listId]?.y,
      "top-flip-x": depth === 0 && topPlace.flipX,
      "top-flip-y": depth === 0 && topPlace.flipY,
    }}
    style:left={depth === 0 && at
      ? `${String(pointPlace?.left ?? at.x)}px`
      : depth === 0 && topPlace.pinLeft !== null
        ? `${String(topPlace.pinLeft)}px`
        : undefined}
    style:top={depth === 0 && at ? `${String(pointPlace?.top ?? at.y)}px` : undefined}
    style:right={depth === 0 && topPlace.pinLeft !== null ? "auto" : undefined}
    onkeydown={(event) => {
      onmenukeydown(event, depth);
    }}
    oncontextmenu={at ? (event) => event.preventDefault() : undefined}
  >
    {#each entries as item, index (item.label)}
      {const childId = $derived(`${listId}-${String(index)}`)}
      {#if item.separatorBefore}
        <li role="separator"></li>
      {/if}
      <li role="none">
        {#if isGroup(item)}
          <button
            type="button"
            id={`${childId}-button`}
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={path[depth] === index}
            aria-controls={childId}
            aria-disabled={item.disabled ? true : undefined}
            tabindex="-1"
            onclick={() => {
              if (!item.disabled) clickGroup(depth, index, listId);
            }}
          >
            {item.label}
          </button>
          {#if path[depth] === index}
            {@render menuList(item.items, depth + 1, childId, `${childId}-button`)}
          {/if}
        {:else}
          <button
            type="button"
            role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={item.checked}
            aria-disabled={item.disabled ? true : undefined}
            title={item.hint}
            aria-description={item.hint}
            tabindex="-1"
            onclick={() => {
              activate(item);
            }}
          >
            {item.label}
          </button>
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

<div
  class={["menu", { end: align === "end", point: at !== undefined }]}
  bind:this={root}
  {onfocusout}
>
  {#if !at}
    <button
      bind:this={button}
      id={buttonId}
      type="button"
      aria-label={name}
      {title}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={menuId}
      onclick={toggle}
      onkeydown={onbuttonkeydown}
    >
      {label}
    </button>
  {/if}
  {#if open}
    {@render menuList(items, 0, menuId, buttonId)}
  {/if}
</div>

<style>
  .menu {
    position: relative;
    display: inline-block;
  }
  button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid transparent;
    padding: 0.125rem 0.5rem;
    cursor: pointer;
  }
  button:hover,
  button[aria-expanded="true"] {
    border-color: #888;
  }
  ul {
    position: absolute;
    left: 0;
    z-index: 10;
    min-width: 8rem;
    white-space: nowrap;
    margin: 0;
    padding: 0.125rem 0;
    list-style: none;
    color: #e5e5e5;
    background: #1a1a1a;
    border: 1px solid #888;
  }
  .menu.point {
    display: contents;
  }
  .menu.point > ul {
    position: fixed;
  }
  .end > ul {
    left: auto;
    right: 0;
  }
  .menu > ul.top-flip-x {
    left: auto;
    right: 0;
  }
  .end > ul.top-flip-x {
    left: 0;
    right: auto;
  }
  .menu > ul.top-flip-y {
    top: auto;
    bottom: 100%;
  }
  li {
    position: relative;
  }
  li[role="separator"] {
    margin: 0.125rem 0;
    border-top: 1px solid #555;
  }
  ul ul {
    left: 100%;
    top: 0;
    right: auto;
  }
  ul ul.flip-x {
    left: auto;
    right: 100%;
  }
  ul ul.flip-y {
    top: auto;
    bottom: 0;
  }
  li button[aria-haspopup="menu"]::after {
    content: "\25B8";
  }
  li button {
    display: block;
    width: 100%;
    text-align: left;
  }
  li button[aria-haspopup="menu"] {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
  }
  li button:hover,
  li button:focus {
    background: #333;
  }
  li button[aria-disabled="true"] {
    color: #aaa;
    cursor: default;
  }
  li button[aria-checked="true"]::before {
    content: "\2713\00a0";
  }
  li button[aria-checked="false"]::before {
    content: "\00a0\00a0";
  }
</style>
