import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PackageInfo } from "../protocol/types";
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

function render(
  proxy: string | null,
  onclose: () => void = () => undefined,
  packages: PackageInfo[] = [],
): HTMLDialogElement {
  app = mount(AboutDialog, { target, props: { proxy, packages, onclose } });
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

describe("AboutDialog packages", () => {
  const packages: PackageInfo[] = [
    { name: "zeta", version: "1.0.0", url: "https://example.org/zeta" },
    { name: "alpha", version: "0.2.0.dev3+gabc1234" },
  ];

  it("shows no package rows without packages", () => {
    render("9.9");
    expect(target.querySelectorAll("dt")).toHaveLength(2);
    expect(target.querySelectorAll("a")).toHaveLength(2);
  });

  it("lists a row per package after Proxy, in order", () => {
    render("9.9", undefined, packages);
    const terms = [...target.querySelectorAll("dt")].map((dt) => dt.textContent);
    expect(terms).toEqual(["Web client", "Proxy", "zeta", "alpha"]);
    const values = [...target.querySelectorAll("dd")].map((dd) => dd.textContent);
    expect(values[2]).toContain("1.0.0");
    expect(values[3]).toContain("0.2.0.dev3+gabc1234");
  });

  it("links a package with a url safely and others not at all", () => {
    render("9.9", undefined, packages);
    const links = [...target.querySelectorAll("a")];
    expect(links.map((link) => link.textContent.trim())).toContain("zeta home page");
    expect(links.some((link) => link.textContent.includes("alpha"))).toBe(false);
    const zeta = links.find((link) => link.textContent.includes("zeta"));
    expect(zeta?.getAttribute("href")).toBe("https://example.org/zeta");
    expect(zeta?.getAttribute("target")).toBe("_blank");
    expect(zeta?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("tags a dev or local package and proxy but not a release or no proxy", () => {
    render("9.9.dev1+gabc", undefined, packages);
    const tags = [...target.querySelectorAll("dd")].map((dd) => dd.querySelector(".dev") !== null);
    expect(tags).toEqual([false, true, false, true]);
  });

  it("tags nothing when not connected", () => {
    render(null);
    expect(target.querySelector(".dev")).toBeNull();
  });
});
