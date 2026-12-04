import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LayoutDialog from "./LayoutDialog.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

beforeEach(() => {
  // jsdom has no showModal or close on a dialog.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  target = document.createElement("div");
  document.body.append(target);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  target.remove();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

interface Props {
  kind: "save" | "rename" | "delete";
  name?: string;
  existing?: string[];
  busy?: boolean;
  error?: string | null;
}

function render(props: Props, onsubmit = vi.fn(), onclose = vi.fn()): HTMLDialogElement {
  app = mount(LayoutDialog, { target, props: { ...props, onsubmit, onclose } });
  flushSync();
  const dialog = target.querySelector("dialog");
  if (!dialog) throw new Error("no dialog");
  return dialog;
}

function field(): HTMLInputElement {
  const found = target.querySelector("input");
  if (!found) throw new Error("no input");
  return found;
}

function submitButton(): HTMLButtonElement {
  const found = target.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!found) throw new Error("no submit");
  return found;
}

async function type(text: string): Promise<void> {
  const input = field();
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  flushSync();
}

async function submit(): Promise<void> {
  target
    .querySelector("form")
    ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await tick();
  flushSync();
}

describe("LayoutDialog", () => {
  it("opens as a modal named by its heading", () => {
    const dialog = render({ kind: "save" });
    expect(dialog.hasAttribute("open")).toBe(true);
    const title = target.querySelector("h2");
    expect(dialog.getAttribute("aria-labelledby")).toBe(title?.id);
    expect(title?.textContent).toBe("Save layout");
  });

  it("labels the name field", () => {
    render({ kind: "save" });
    const label = target.querySelector("label");
    expect(label?.textContent).toBe("Layout name");
    expect(label?.getAttribute("for")).toBe(field().id);
    expect(field().maxLength).toBe(64);
  });

  it("disables Save while the name is empty or spaces, and enables it with text", async () => {
    render({ kind: "save" });
    expect(submitButton().disabled).toBe(true);
    await type("   ");
    expect(submitButton().disabled).toBe(true);
    await type("Combat");
    expect(submitButton().disabled).toBe(false);
  });

  it("submits the trimmed name", async () => {
    const onsubmit = vi.fn();
    render({ kind: "save" }, onsubmit);
    await type("  Combat  ");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith("Combat");
  });

  it("does not submit an empty name or while busy", async () => {
    const onsubmit = vi.fn();
    render({ kind: "save", busy: true }, onsubmit);
    await type("x");
    expect(submitButton().disabled).toBe(true);
    await submit();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("says a save replaces a layout that has the name", async () => {
    render({ kind: "save", existing: ["Combat"] });
    expect(target.textContent).not.toContain("is replaced");
    await type(" Combat");
    expect(target.textContent).toContain("A layout with this name is replaced.");
  });

  it("starts a rename with the current name and sends the new one", async () => {
    const onsubmit = vi.fn();
    render({ kind: "rename", name: "Combat" }, onsubmit);
    expect(target.querySelector("h2")?.textContent).toBe("Rename layout");
    expect(target.querySelector("label")?.textContent).toBe("New name");
    expect(field().value).toBe("Combat");
    await type("Fight");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith("Fight");
  });

  it("asks to confirm a delete and sends the layout's name", async () => {
    const onsubmit = vi.fn();
    render({ kind: "delete", name: "Combat" }, onsubmit);
    expect(target.querySelector("input")).toBeNull();
    expect(target.querySelector("p")?.textContent).toContain('"Combat"');
    expect(submitButton().textContent.trim()).toBe("Delete");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith("Combat");
  });

  it("shows an error as an alert", () => {
    render({ kind: "save", error: "A layout with that name already exists." });
    expect(target.querySelector('[role="alert"]')?.textContent).toBe(
      "A layout with that name already exists.",
    );
  });

  it("has no alert without an error", () => {
    render({ kind: "save" });
    expect(target.querySelector('[role="alert"]')).toBeNull();
  });

  it("closes from Close and Cancel, on a backdrop click and on a native close", () => {
    const onclose = vi.fn();
    const dialog = render({ kind: "save" }, vi.fn(), onclose);
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    expect(onclose).toHaveBeenCalledTimes(1);
    dialog.setAttribute("open", "");
    [...target.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel")?.click();
    expect(onclose).toHaveBeenCalledTimes(2);
    target.querySelector("h2")?.click();
    expect(onclose).toHaveBeenCalledTimes(2);
    dialog.click();
    expect(onclose).toHaveBeenCalledTimes(3);
    dialog.dispatchEvent(new Event("close"));
    expect(onclose).toHaveBeenCalledTimes(4);
  });
});
