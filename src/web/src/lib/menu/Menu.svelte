<script lang="ts">
  import { tick } from "svelte";

  import { focusInput } from "../terminal/focus";

  type Item = { label: string; select: () => void; checked?: boolean; disabled?: boolean };

  let {
    label,
    items,
    name,
    align = "start",
  }: {
    label: string;
    items: readonly Item[];
    /** Accessible name for the button when the label alone does not say what it opens. */
    name?: string;
    /** Which edge of the button the list lines up with. */
    align?: "start" | "end";
  } = $props();

  const id = $props.id();
  const menuId = `menu-${id}`;
  const buttonId = `menu-button-${id}`;

  let open = $state(false);
  let button: HTMLButtonElement | undefined = $state();
  let list: HTMLUListElement | undefined = $state();

  /** Move the focus back to the menu button (used when the menu closes with the keyboard). */
  export function focusButton(): void {
    button?.focus();
  }

  function entries(): HTMLButtonElement[] {
    return list
      ? [
          ...list.querySelectorAll<HTMLButtonElement>(
            '[role="menuitem"], [role="menuitemcheckbox"]',
          ),
        ]
      : [];
  }

  async function show(which: "first" | "last"): Promise<void> {
    open = true;
    await tick();
    const all = entries();
    (which === "first" ? all[0] : all[all.length - 1])?.focus();
  }

  function hide(): void {
    open = false;
  }

  function toggle(): void {
    if (open) {
      hide();
      focusInput();
    } else {
      void show("first");
    }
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

  function onmenukeydown(event: KeyboardEvent): void {
    const all = entries();
    if (all.length === 0) {
      if (event.key === "Escape") {
        event.preventDefault();
        hide();
        focusButton();
      } else if (event.key === "Tab") {
        hide();
      }
      return;
    }
    const at = all.findIndex((entry) => entry === document.activeElement);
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
      case "Escape":
        event.preventDefault();
        hide();
        focusButton();
        return;
      case "Tab":
        hide();
        return;
      default:
        return;
    }
    event.preventDefault();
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
    hide();
  }

  function activate(item: Item): void {
    if (item.disabled) return;
    hide();
    item.select();
  }
</script>

<div class="menu" class:end={align === "end"} {onfocusout}>
  <button
    bind:this={button}
    id={buttonId}
    type="button"
    aria-label={name}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={menuId}
    onclick={toggle}
    onkeydown={onbuttonkeydown}
  >
    {label}
  </button>
  {#if open}
    <ul
      id={menuId}
      role="menu"
      aria-labelledby={buttonId}
      bind:this={list}
      onkeydown={onmenukeydown}
    >
      {#each items as item (item.label)}
        <li role="none">
          <button
            type="button"
            role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={item.checked}
            aria-disabled={item.disabled ? true : undefined}
            tabindex="-1"
            onclick={() => {
              activate(item);
            }}
          >
            {item.label}
          </button>
        </li>
      {/each}
    </ul>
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
    background: #1a1a1a;
    border: 1px solid #888;
  }
  .end ul {
    left: auto;
    right: 0;
  }
  li button {
    display: block;
    width: 100%;
    text-align: left;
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
