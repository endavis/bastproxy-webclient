import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AboutDialog from "./AboutDialog.svelte";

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

function render(proxy: string | null, onclose: () => void = () => undefined): HTMLDialogElement {
  app = mount(AboutDialog, { target, props: { proxy, onclose } });
  flushSync();
  const dialog = target.querySelector("dialog");
  if (!dialog) throw new Error("no dialog");
  return dialog;
}

describe("AboutDialog", () => {
  it("opens as a modal, named by its heading", () => {
    const dialog = render("9.9");
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.getAttribute("aria-labelledby")).toBe("about-title");
    expect(target.querySelector("#about-title")?.textContent).toBe("About");
  });

  it("shows the client and proxy versions", () => {
    render("9.9");
    expect(target.querySelector("dl")?.textContent).toContain("Web client");
    expect(target.querySelector("dl")?.textContent).toContain("dev");
    expect(target.querySelector("dl")?.textContent).toContain("9.9");
  });

  it("says not connected without a proxy version", () => {
    render(null);
    expect(target.querySelector("dl")?.textContent).toContain("not connected");
  });

  it("links to both repositories safely", () => {
    render("9.9");
    const links = [...target.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://github.com/endavis/bastproxy-webclient",
      "https://github.com/endavis/bastproxy",
    ]);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("closes from the Close button and reports it", () => {
    const onclose = vi.fn();
    const dialog = render("9.9", onclose);
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("closes on a click on the backdrop but not on one inside", () => {
    const onclose = vi.fn();
    const dialog = render("9.9", onclose);
    target.querySelector("h2")?.click();
    expect(onclose).not.toHaveBeenCalled();
    dialog.click();
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("reports a native close, such as Escape", () => {
    const onclose = vi.fn();
    const dialog = render("9.9", onclose);
    dialog.dispatchEvent(new Event("close"));
    expect(onclose).toHaveBeenCalledTimes(1);
  });
});
