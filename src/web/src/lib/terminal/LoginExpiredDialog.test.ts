import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LoginExpiredDialog from "./LoginExpiredDialog.svelte";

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

function render(onclose: () => void = () => undefined): HTMLDialogElement {
  app = mount(LoginExpiredDialog, {
    target,
    props: { href: "/login?next=/webclient/", onclose },
  });
  flushSync();
  const dialog = target.querySelector("dialog");
  if (!dialog) throw new Error("no dialog");
  return dialog;
}

describe("LoginExpiredDialog", () => {
  it("opens as a modal, named by its heading", () => {
    const dialog = render();
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.getAttribute("aria-labelledby")).toBe("login-expired-title");
    expect(target.querySelector("#login-expired-title")?.textContent).toBe("Login expired");
  });

  it("has a Log in link to the given address, in the same tab", () => {
    render();
    const link = target.querySelector("a");
    expect(link?.textContent).toBe("Log in");
    expect(link?.getAttribute("href")).toBe("/login?next=/webclient/");
    expect(link?.hasAttribute("target")).toBe(false);
  });

  it("closes from the Close button and reports it", () => {
    const onclose = vi.fn();
    const dialog = render(onclose);
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("closes on a click on the backdrop but not on one inside", () => {
    const onclose = vi.fn();
    const dialog = render(onclose);
    target.querySelector("h2")?.click();
    expect(onclose).not.toHaveBeenCalled();
    dialog.click();
    expect(onclose).toHaveBeenCalledTimes(1);
  });
});
