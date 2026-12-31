import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubDialog } from "../view/testing/promptHost";
import RoomFormDialog from "./RoomFormDialog.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
const onsubmit = vi.fn();
const onclose = vi.fn();

function render(props: Partial<ComponentProps<typeof RoomFormDialog>> = {}): void {
  app = mount(RoomFormDialog, {
    target,
    props: {
      title: "Note for room 5",
      label: "Note",
      maxlength: 2000,
      submitLabel: "Save",
      onsubmit,
      onclose,
      ...props,
    },
  });
  flushSync();
}

function field(): HTMLTextAreaElement {
  const found = target.querySelector("textarea");
  if (!found) throw new Error("no field");
  return found;
}

function save(): HTMLButtonElement {
  const found = target.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!found) throw new Error("no submit");
  return found;
}

async function type(text: string): Promise<void> {
  field().value = text;
  field().dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  flushSync();
}

async function submit(): Promise<void> {
  target
    .querySelector("form")
    ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await tick();
}

beforeEach(() => {
  onsubmit.mockReset();
  onclose.mockReset();
  unstub = stubDialog();
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  unstub();
});

describe("RoomFormDialog", () => {
  it("opens modal with the title, the label and the text field", () => {
    render();
    const dialog = target.querySelector("dialog");
    expect(dialog?.hasAttribute("open")).toBe(true);
    expect(dialog?.getAttribute("aria-labelledby")).toBe(target.querySelector("h2")?.id);
    expect(target.querySelector("h2")?.textContent).toBe("Note for room 5");
    expect(target.querySelector("label")?.textContent).toBe("Note");
    expect(field().getAttribute("maxlength")).toBe("2000");
  });

  it("starts with the initial text once ready", () => {
    render({ initial: "Buy a sword." });
    expect(field().value).toBe("Buy a sword.");
  });

  it("keeps the field and Save off while not ready", async () => {
    render({ ready: false });
    expect(field().disabled).toBe(true);
    expect(save().disabled).toBe(true);
    await submit();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("submits the text exactly as typed, spaces and all", async () => {
    render({ initial: "a" });
    await type("  two\nlines  ");
    await submit();
    expect(onsubmit).toHaveBeenCalledExactlyOnceWith("  two\nlines  ");
  });

  it("submits an empty text, which removes the note", async () => {
    render({ initial: "old" });
    await type("");
    await submit();
    expect(onsubmit).toHaveBeenCalledExactlyOnceWith("");
  });

  it("does not submit while busy", async () => {
    render({ initial: "a", busy: true });
    expect(save().disabled).toBe(true);
    await submit();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("shows an error inline as text", () => {
    render({ error: "no <b>room</b>" });
    const alert = target.querySelector('[role="alert"]');
    expect(alert?.textContent).toBe("no <b>room</b>");
    expect(alert?.querySelector("b")).toBeNull();
  });

  it("shows the hint", () => {
    render({ hint: "An empty note removes it." });
    expect(target.querySelector(".note")?.textContent).toBe("An empty note removes it.");
  });

  it("closes from Cancel, the close button and the backdrop", () => {
    render();
    const buttons = [...target.querySelectorAll<HTMLButtonElement>("button[type=button]")];
    expect(buttons.map((button) => button.textContent.trim())).toEqual(["×", "Cancel"]);
    buttons[1]?.click();
    expect(onclose).toHaveBeenCalledTimes(1);
    target.querySelector("dialog")?.setAttribute("open", "");
    buttons[0]?.click();
    expect(onclose).toHaveBeenCalledTimes(2);
    target.querySelector("dialog")?.setAttribute("open", "");
    target.querySelector("dialog")?.click();
    expect(onclose).toHaveBeenCalledTimes(3);
  });
});
