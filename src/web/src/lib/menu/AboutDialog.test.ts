import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PackageInfo } from "../protocol/types";
import AboutDialog from "./AboutDialog.svelte";

const versionMock = vi.hoisted(() => ({ client: "dev" }));
vi.mock("../version", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../version")>();
  return {
    ...actual,
    get clientVersion(): string {
      return versionMock.client;
    },
  };
});

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;

beforeEach(() => {
  versionMock.client = "dev";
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
    expect(target.querySelector("table")?.textContent).toContain("Web client");
    expect(target.querySelector("table")?.textContent).toContain("dev");
    expect(target.querySelector("table")?.textContent).toContain("9.9");
  });

  it("says not connected without a proxy version", () => {
    render(null);
    expect(target.querySelector("table")?.textContent).toContain("not connected");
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
    expect(target.querySelectorAll("tbody th")).toHaveLength(2);
    expect(target.querySelectorAll("a")).toHaveLength(2);
  });

  it("lists a row per package after Proxy, in order", () => {
    render("9.9", undefined, packages);
    const terms = [...target.querySelectorAll("tbody th")].map((th) => th.textContent);
    expect(terms).toEqual(["Web client", "Proxy", "zeta", "alpha"]);
    const values = [...target.querySelectorAll("tbody td:nth-child(2)")].map(
      (td) => td.textContent,
    );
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
    versionMock.client = "0.0.1.dev64+gab87ed679";
    render("9.9.dev1+gabc", undefined, packages);
    const tags = [...target.querySelectorAll("tbody td:nth-child(2)")].map(
      (td) => td.querySelector(".dev") !== null,
    );
    expect(tags).toEqual([true, true, false, true]);
  });

  it("tags a dev or local web client version in the Web client row", () => {
    versionMock.client = "0.0.1.dev64+gab87ed679";
    render("1.0.0");
    expect(target.querySelector("tbody tr:first-child .dev")?.textContent).toBe("dev");
  });

  it("does not tag a release web client version", () => {
    versionMock.client = "1.2.3";
    render("1.0.0");
    expect(target.querySelector("tbody tr:first-child .dev")).toBeNull();
  });

  it("tags nothing when not connected", () => {
    render(null);
    expect(target.querySelector(".dev")).toBeNull();
  });
});

describe("AboutDialog table", () => {
  const packages: PackageInfo[] = [
    { name: "zeta", version: "1.0.0", url: "https://example.org/zeta" },
    { name: "alpha", version: "0.2.0.dev3+gabc1234" },
  ];

  function rows(): HTMLTableRowElement[] {
    return [...target.querySelectorAll<HTMLTableRowElement>("tbody tr")];
  }

  it("is one table with a caption and Component, Version, Link column headers", () => {
    render("9.9", undefined, packages);
    expect(target.querySelectorAll("table")).toHaveLength(1);
    expect(target.querySelector("caption")?.textContent.trim()).not.toBe("");
    const headers = [...target.querySelectorAll('thead th[scope="col"]')];
    expect(headers.map((th) => th.textContent)).toEqual(["Component", "Version", "Link"]);
  });

  it("has three cells in every row and no separate link list", () => {
    render("9.9", undefined, packages);
    expect(rows()).toHaveLength(4);
    for (const row of rows()) expect(row.children).toHaveLength(3);
    expect(target.querySelector("ul")).toBeNull();
    expect(target.querySelector("dl")).toBeNull();
  });

  it("puts each link in its own component's row", () => {
    render("9.9", undefined, packages);
    const linkTexts = rows().map((row) => row.querySelector("a")?.textContent.trim());
    expect(linkTexts).toEqual([
      "bastproxy-webclient on GitHub",
      "bastproxy on GitHub",
      "zeta home page",
      undefined,
    ]);
    expect(rows()[2]?.querySelector("a")?.getAttribute("href")).toBe("https://example.org/zeta");
  });

  it("leaves the link cell empty for a package without a url", () => {
    render("9.9", undefined, packages);
    const cell = rows()[3]?.children[2];
    expect(cell?.textContent.trim()).toBe("");
    expect(cell?.querySelector("a")).toBeNull();
  });

  it("shows not connected in the Proxy row", () => {
    render(null);
    expect(rows()[1]?.children[1]?.textContent).toContain("not connected");
  });

  it("tags a dev proxy version and not a release one", () => {
    render("9.9.dev1+gabc");
    expect(rows()[1]?.querySelector(".dev")).not.toBeNull();
    void unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render("9.9.0");
    expect(rows()[1]?.querySelector(".dev")).toBeNull();
  });
});
