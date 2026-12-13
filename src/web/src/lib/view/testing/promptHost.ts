// Test helpers for the prompt dialog: jsdom has no showModal, so stub it, mount the host that
// shows prompts, and fill in or dismiss the dialog the way a user would.

import { flushSync, mount, tick, unmount } from "svelte";

import PromptHost from "../PromptHost.svelte";

/** Gives jsdom's dialog a showModal and close; returns the function that removes them. */
export function stubDialog(): () => void {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  return () => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  };
}

/** Mounts the prompt host in its own container; returns the function that unmounts it. */
export function mountPromptHost(): () => void {
  const host = document.createElement("div");
  document.body.append(host);
  const app = mount(PromptHost, { target: host });
  flushSync();
  return () => {
    void unmount(app);
    host.remove();
  };
}

/** The prompt dialog currently open, if any. */
export function promptDialog(): HTMLDialogElement | null {
  return document.querySelector<HTMLDialogElement>("dialog[open]");
}

function inputs(): (HTMLInputElement | HTMLSelectElement)[] {
  const found = promptDialog()?.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
    "input, select",
  );
  return [...(found ?? [])];
}

async function settle(): Promise<void> {
  await tick();
  flushSync();
}

/** Types into the dialog's fields in order; a value of undefined leaves a field as it is. */
export async function fillPrompt(values: readonly (string | undefined)[]): Promise<void> {
  const fields = inputs();
  values.forEach((value, index) => {
    const input = fields[index];
    if (input === undefined || value === undefined) return;
    input.value = value;
    const kind = input instanceof HTMLSelectElement ? "change" : "input";
    input.dispatchEvent(new Event(kind, { bubbles: true }));
  });
  await settle();
}

/** Presses OK (submits the form). */
export async function submitPrompt(): Promise<void> {
  promptDialog()
    ?.querySelector("form")
    ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await settle();
}

/** Presses Cancel. */
export async function cancelPrompt(): Promise<void> {
  [...(promptDialog()?.querySelectorAll("button") ?? [])]
    .find((button) => button.textContent.trim() === "Cancel")
    ?.click();
  await settle();
}

/** Waits for a prompt dialog to open. */
export async function openedPrompt(): Promise<HTMLDialogElement> {
  await waitUntil(() => promptDialog() !== null);
  const dialog = promptDialog();
  if (dialog === null) throw new Error("no prompt dialog");
  return dialog;
}

async function waitUntil(check: () => boolean): Promise<void> {
  for (let tries = 0; tries < 50 && !check(); tries++) await settle();
}
