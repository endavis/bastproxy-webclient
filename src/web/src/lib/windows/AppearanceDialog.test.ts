import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Appearance } from "./appearance";
import AppearanceDialog from "./AppearanceDialog.svelte";
import { COLOR_PARTS, type ColorPart } from "./colors";
import type { WindowFont } from "./font";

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

const drawn = new Set<ColorPart>(["background", "text"]);
const scopes = [
  { id: "global", label: "Global", kind: "global" as const },
  { id: "output", label: "Main output", kind: "output" as const },
  { id: "window:a", label: "Alpha", kind: "window" as const, drawn },
  { id: "window:b", label: "Beta", kind: "window" as const, drawn: new Set<ColorPart>(["text"]) },
];

interface Options {
  scope?: string;
  defaults?: Appearance;
  outputFont?: WindowFont;
  windows?: Record<string, Appearance>;
}

function render(options: Options = {}): {
  dialog: HTMLDialogElement;
  onchange: ReturnType<typeof vi.fn>;
  onclear: ReturnType<typeof vi.fn>;
  onclose: ReturnType<typeof vi.fn>;
} {
  const onchange = vi.fn();
  const onclear = vi.fn();
  const onclose = vi.fn();
  app = mount(AppearanceDialog, {
    target,
    props: {
      scopes,
      scope: options.scope ?? "global",
      defaults: options.defaults ?? {},
      outputFont: options.outputFont ?? {},
      windows: options.windows ?? {},
      onchange,
      onclear,
      onclose,
    },
  });
  flushSync();
  const dialog = target.querySelector("dialog");
  if (!dialog) throw new Error("no dialog");
  return { dialog, onchange, onclear, onclose };
}

function select(label: string): HTMLSelectElement {
  const found = [...target.querySelectorAll<HTMLSelectElement>("select")].find(
    (node) => node.labels?.[0]?.textContent.trim() === label,
  );
  if (!found) throw new Error(`no select ${label}`);
  return found;
}

function optionTexts(node: HTMLSelectElement): string[] {
  return [...node.options].map((option) => option.textContent.trim());
}

async function choose(node: HTMLSelectElement, value: string): Promise<void> {
  node.value = value;
  node.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
  flushSync();
}

function colourInput(part: string): HTMLInputElement {
  const found = target.querySelector<HTMLInputElement>(`input[aria-label="${part} colour"]`);
  if (!found) throw new Error(`no colour input ${part}`);
  return found;
}

function useGlobal(part: string): HTMLInputElement {
  const found = target.querySelector<HTMLInputElement>(
    `input[aria-label="Use global ${part} colour"]`,
  );
  if (!found) throw new Error(`no Use global ${part}`);
  return found;
}

function button(text: string): HTMLButtonElement {
  const found = [...target.querySelectorAll<HTMLButtonElement>("button")].find(
    (node) => node.textContent.trim() === text,
  );
  if (!found) throw new Error(`no button ${text}`);
  return found;
}

describe("AppearanceDialog structure", () => {
  it("is a modal named Appearance with the scope select focused", () => {
    const { dialog } = render();
    expect(dialog.hasAttribute("open")).toBe(true);
    const title = target.querySelector("h2");
    expect(title?.textContent).toBe("Appearance");
    expect(dialog.getAttribute("aria-labelledby")).toBe(title?.id);
    expect(select("Scope").hasAttribute("autofocus")).toBe(true);
  });

  it("lists the scopes in order and opens on the given one", () => {
    render({ scope: "window:a" });
    expect(optionTexts(select("Scope"))).toEqual(["Global", "Main output", "Alpha", "Beta"]);
    expect(select("Scope").value).toBe("window:a");
  });

  it("gives every control an accessible name", () => {
    render({ scope: "window:a" });
    for (const node of target.querySelectorAll<HTMLElement>("select, input, button")) {
      const named =
        node.getAttribute("aria-label") !== null ||
        (node as HTMLInputElement).labels?.[0] !== undefined ||
        node.textContent.trim() !== "";
      expect(named).toBe(true);
    }
  });
});

describe("AppearanceDialog Global scope", () => {
  it("shows every colour part, Default fonts and Opaque transparency", () => {
    render();
    expect(target.querySelectorAll('input[type="color"]')).toHaveLength(COLOR_PARTS.length);
    expect(COLOR_PARTS).toHaveLength(9);
    expect(optionTexts(select("Font type"))[0]).toBe("Default");
    expect(optionTexts(select("Font size"))[0]).toBe("Default (100%)");
    expect(optionTexts(select("Transparency"))).toEqual(["Opaque", "10%", "25%", "50%", "75%"]);
    expect(target.querySelector('input[type="checkbox"]')).toBeNull();
  });

  it("reports the whole next value for a type, a size and a transparency", async () => {
    const { onchange } = render({ defaults: { fontSize: 120 } });
    await choose(select("Font type"), "courier");
    expect(onchange).toHaveBeenLastCalledWith("global", { fontFamily: "courier", fontSize: 120 });
    await choose(select("Font size"), "");
    expect(onchange).toHaveBeenLastCalledWith("global", {});
    await choose(select("Transparency"), "50");
    expect(onchange).toHaveBeenLastCalledWith("global", { fontSize: 120, transparency: 50 });
  });

  it("adds a stored off-list size as an option", () => {
    render({ defaults: { fontSize: 105 } });
    expect(optionTexts(select("Font size"))).toContain("105%");
    expect(select("Font size").value).toBe("105");
  });

  it("reports a picked colour live and resets one part", async () => {
    const { onchange } = render({ defaults: { colors: { text: "#112233", border: "#445566" } } });
    const input = colourInput("Text");
    input.value = "#aabbcc";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onchange).toHaveBeenLastCalledWith("global", {
      colors: { text: "#aabbcc", border: "#445566" },
    });
    button("Reset Text").click();
    expect(onchange).toHaveBeenLastCalledWith("global", { colors: { border: "#445566" } });
    expect(button("Reset Background").disabled).toBe(true);
  });

  it("labels an unset colour as default and drops the colours when the last is reset", () => {
    const { onchange } = render({ defaults: { colors: { text: "#112233" } } });
    expect(target.textContent).toContain("#1a1a1a (default)");
    button("Reset Text").click();
    expect(onchange).toHaveBeenLastCalledWith("global", {});
  });
});

describe("AppearanceDialog Main output scope", () => {
  it("shows Font only", () => {
    render({ scope: "output", outputFont: { fontFamily: "sans" } });
    expect(select("Font type").value).toBe("sans");
    expect(optionTexts(select("Font type"))[0]).toBe("Default");
    expect(target.querySelector("fieldset")).toBeNull();
    expect(target.querySelector('select[id^="appearance-fade"]')).toBeNull();
  });

  it("reports a font change for the output scope", async () => {
    const { onchange } = render({ scope: "output" });
    await choose(select("Font size"), "130");
    expect(onchange).toHaveBeenLastCalledWith("output", { fontSize: 130 });
  });
});

describe("AppearanceDialog window scope", () => {
  it("shows only the drawn parts, Use global options and Opaque", () => {
    render({ scope: "window:a" });
    expect([...target.querySelectorAll('input[type="color"]')].map((n) => n.ariaLabel)).toEqual([
      "Background colour",
      "Text colour",
    ]);
    expect(optionTexts(select("Font type"))[0]).toBe("Use global");
    expect(optionTexts(select("Font size"))[0]).toBe("Use global");
    expect(optionTexts(select("Transparency"))).toEqual([
      "Use global",
      "Opaque",
      "10%",
      "25%",
      "50%",
      "75%",
    ]);
    expect(useGlobal("Text").checked).toBe(true);
    expect(target.querySelector("button[disabled]")).toBeNull();
    expect(target.textContent).not.toContain("Reset Text");
  });

  it("shows the global colour and says so while the window inherits it", () => {
    render({ scope: "window:a", defaults: { colors: { text: "#112233" } } });
    expect(colourInput("Text").value).toBe("#112233");
    expect(target.textContent).toContain("#112233 (global)");
    expect(target.textContent).toContain("#1a1a1a (default)");
  });

  it("switching scope shows that scope's parts", async () => {
    render({ scope: "window:a" });
    await choose(select("Scope"), "window:b");
    expect(target.querySelectorAll('input[type="color"]')).toHaveLength(1);
  });

  it("picking a colour sets it as the window's own", () => {
    const { onchange } = render({ scope: "window:a", windows: { a: { fontSize: 90 } } });
    const input = colourInput("Background");
    input.value = "#336699";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(onchange).toHaveBeenLastCalledWith("window:a", {
      fontSize: 90,
      colors: { background: "#336699" },
    });
  });

  it("unchecking Use global stores the current effective colour, checking clears it", () => {
    const first = render({
      scope: "window:a",
      defaults: { colors: { text: "#112233" } },
    });
    const box = useGlobal("Text");
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(first.onchange).toHaveBeenLastCalledWith("window:a", { colors: { text: "#112233" } });
  });

  it("checking Use global removes the window's own colour", () => {
    const { onchange } = render({
      scope: "window:a",
      windows: { a: { colors: { text: "#abcdef", background: "#000001" } } },
    });
    const box = useGlobal("Text");
    expect(box.checked).toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onchange).toHaveBeenLastCalledWith("window:a", { colors: { background: "#000001" } });
  });

  it("reports Opaque as 0 and Use global as absent", async () => {
    const { onchange } = render({ scope: "window:a", windows: { a: { transparency: 50 } } });
    await choose(select("Transparency"), "0");
    expect(onchange).toHaveBeenLastCalledWith("window:a", { transparency: 0 });
    await choose(select("Transparency"), "");
    expect(onchange).toHaveBeenLastCalledWith("window:a", {});
  });
});

describe("AppearanceDialog closing", () => {
  it("Use global for this window reports an empty appearance for the scope", () => {
    const { onchange, onclose } = render({ scope: "window:a", windows: { a: { fontSize: 90 } } });
    button("Use global for this window").click();
    expect(onchange).toHaveBeenCalledWith("window:a", {});
    expect(onclose).not.toHaveBeenCalled();
  });

  it("OK closes as kept", () => {
    const { onclose } = render();
    button("OK").click();
    expect(onclose).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("Cancel, the close button, the backdrop and a native close are not kept", () => {
    const cancel = render();
    button("Cancel").click();
    expect(cancel.onclose).toHaveBeenCalledExactlyOnceWith(false);
    if (app) void unmount(app);
    app = undefined;

    const cross = render();
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    expect(cross.onclose).toHaveBeenCalledExactlyOnceWith(false);
    if (app) void unmount(app);
    app = undefined;

    const backdrop = render();
    backdrop.dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(backdrop.onclose).toHaveBeenCalledExactlyOnceWith(false);
    if (app) void unmount(app);
    app = undefined;

    const native = render();
    native.dialog.dispatchEvent(new Event("close"));
    expect(native.onclose).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("a click inside the dialog does not close it", () => {
    const { onclose } = render();
    target.querySelector("h2")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onclose).not.toHaveBeenCalled();
  });
});

function maybeButton(text: string): HTMLButtonElement | undefined {
  return [...target.querySelectorAll<HTMLButtonElement>("button")].find(
    (node) => node.textContent.trim() === text,
  );
}

async function settle(): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    await tick();
    flushSync();
  }
}

describe("AppearanceDialog window overrides", () => {
  it("labels the bottom button per scope", async () => {
    render({ scope: "window:a" });
    expect(maybeButton("Use global for this window")).toBeDefined();
    expect(maybeButton("Reset")).toBeUndefined();
    await choose(select("Scope"), "output");
    expect(maybeButton("Reset")).toBeDefined();
    expect(maybeButton("Use global for this window")).toBeUndefined();
    await choose(select("Scope"), "global");
    expect(maybeButton("Reset")).toBeDefined();
  });

  it("shows Clear all window overrides in the Global scope only", async () => {
    render();
    expect(maybeButton("Clear all window overrides")).toBeDefined();
    await choose(select("Scope"), "output");
    expect(maybeButton("Clear all window overrides")).toBeUndefined();
    await choose(select("Scope"), "window:a");
    expect(maybeButton("Clear all window overrides")).toBeUndefined();
  });

  it("asks first, moves focus into the confirmation and does not clear yet", async () => {
    const { onclear } = render();
    button("Clear all window overrides").click();
    await settle();
    const alert = target.querySelector('[role="alertdialog"]');
    expect(alert).not.toBeNull();
    expect(alert?.getAttribute("aria-labelledby")).not.toBeNull();
    expect(alert?.getAttribute("aria-describedby")).not.toBeNull();
    expect(document.activeElement).toBe(button("Keep overrides"));
    expect(onclear).not.toHaveBeenCalled();
  });

  it("confirming clears, closes only the confirmation and returns focus", async () => {
    const { onclear, onclose } = render();
    button("Clear all window overrides").click();
    await settle();
    button("Clear overrides").click();
    await settle();
    expect(onclear).toHaveBeenCalledOnce();
    expect(target.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onclose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Clear all window overrides"));
  });

  it("Keep overrides dismisses the confirmation without clearing", async () => {
    const { onclear, onclose } = render();
    button("Clear all window overrides").click();
    await settle();
    button("Keep overrides").click();
    await settle();
    expect(onclear).not.toHaveBeenCalled();
    expect(onclose).not.toHaveBeenCalled();
    expect(target.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(button("Clear all window overrides"));
  });

  it("Escape while confirming dismisses only the confirmation", async () => {
    const { dialog, onclear, onclose } = render();
    button("Clear all window overrides").click();
    await settle();
    const escape = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(escape);
    await settle();
    expect(escape.defaultPrevented).toBe(true);
    expect(target.querySelector('[role="alertdialog"]')).toBeNull();
    expect(onclear).not.toHaveBeenCalled();
    expect(onclose).not.toHaveBeenCalled();

    const second = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });
});
