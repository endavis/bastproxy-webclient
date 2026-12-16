import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PromptField } from "./model";
import PromptDialog from "./PromptDialog.svelte";
import { stubDialog } from "./testing/promptHost";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;

beforeEach(() => {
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

const field = (name: string, extra: Partial<PromptField> = {}): PromptField => ({
  name,
  label: name.toUpperCase(),
  required: true,
  ...extra,
});

function render(
  fields: PromptField[],
  onsubmit = vi.fn(),
  oncancel = vi.fn(),
  tab: string | null = null,
): HTMLDialogElement {
  app = mount(PromptDialog, {
    target,
    props: { title: "Rename", hint: "#bp.demo.rename old", fields, tab, onsubmit, oncancel },
  });
  flushSync();
  const dialog = target.querySelector("dialog");
  if (!dialog) throw new Error("no dialog");
  return dialog;
}

function unmountApp(): void {
  if (app) void unmount(app);
  app = undefined;
  target.replaceChildren();
}

const inputs = (): HTMLInputElement[] => [...target.querySelectorAll("input")];

function ok(): HTMLButtonElement {
  const found = target.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!found) throw new Error("no OK");
  return found;
}

async function type(index: number, text: string): Promise<void> {
  const input = inputs()[index];
  if (!input) throw new Error("no input");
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

describe("PromptDialog", () => {
  it("opens as a modal named by its title and described by the command line", () => {
    const dialog = render([field("a")]);
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.hasAttribute("data-owns-focus")).toBe(true);
    const title = target.querySelector("h2");
    expect(title?.textContent).toBe("Rename");
    expect(dialog.getAttribute("aria-labelledby")).toBe(title?.id);
    const hint = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toBe("#bp.demo.rename old");
  });

  it("labels each field, with its placeholder and default, and marks a required one", () => {
    render([
      field("a", { placeholder: "an old name", default: "start" }),
      field("b", { required: false }),
    ]);
    const labels = [...target.querySelectorAll("label")];
    expect(labels.map((label) => label.textContent.trim())).toEqual(["A", "B (optional)"]);
    labels.forEach((label, index) => {
      expect(label.getAttribute("for")).toBe(inputs()[index]?.id);
    });
    expect(inputs()[0]?.placeholder).toBe("an old name");
    expect(inputs()[0]?.value).toBe("start");
    expect(inputs()[0]?.getAttribute("aria-required")).toBe("true");
    expect(inputs()[1]?.getAttribute("aria-required")).toBe("false");
    expect(inputs()[1]?.value).toBe("");
    expect(inputs()[0]?.autocomplete).toBe("off");
    expect(inputs()[0]?.type).toBe("text");
  });

  it("asks for the first field to take the focus", () => {
    render([field("a"), field("b")]);
    expect(inputs()[0]?.hasAttribute("autofocus")).toBe(true);
    expect(inputs()[1]?.hasAttribute("autofocus")).toBe(false);
  });

  it("disables OK until every required field has text", async () => {
    render([field("a"), field("b")]);
    expect(ok().disabled).toBe(true);
    await type(0, "x");
    expect(ok().disabled).toBe(true);
    await type(1, "   ");
    expect(ok().disabled).toBe(true);
    await type(1, "y");
    expect(ok().disabled).toBe(false);
  });

  it("enables OK at once when the defaults fill the required fields", () => {
    render([field("a", { default: "x" })]);
    expect(ok().disabled).toBe(false);
  });

  it("lets an optional field stay empty, but blocks a gap and says so", async () => {
    render([field("a"), field("b", { required: false }), field("c", { required: false })]);
    await type(0, "x");
    expect(ok().disabled).toBe(false);
    expect(target.querySelector(".note")).toBeNull();
    await type(2, "z");
    expect(ok().disabled).toBe(true);
    expect(target.querySelector(".note")?.textContent).toContain("empty field");
    await type(1, "y");
    expect(ok().disabled).toBe(false);
    expect(target.querySelector(".note")).toBeNull();
  });

  it("does not say a gap blocks OK while a required field is still empty", async () => {
    render([field("a"), field("b", { required: false }), field("c", { required: false })]);
    await type(2, "z");
    expect(ok().disabled).toBe(true);
    expect(target.querySelector(".note")).toBeNull();
  });

  it("submits the values in order", async () => {
    const onsubmit = vi.fn();
    render([field("a"), field("b", { default: "d" })], onsubmit);
    await type(0, "one");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith(["one", "d"]);
  });

  it("does not submit while a required field is empty", async () => {
    const onsubmit = vi.fn();
    render([field("a")], onsubmit);
    await submit();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("cancels from Close and Cancel, on a backdrop click and on a native close", () => {
    const oncancel = vi.fn();
    const dialog = render([field("a")], vi.fn(), oncancel);
    target.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    expect(oncancel).toHaveBeenCalledTimes(1);
    dialog.setAttribute("open", "");
    [...target.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel")?.click();
    expect(oncancel).toHaveBeenCalledTimes(2);
    target.querySelector("h2")?.click();
    expect(oncancel).toHaveBeenCalledTimes(2);
    dialog.click();
    expect(oncancel).toHaveBeenCalledTimes(3);
    dialog.dispatchEvent(new Event("close"));
    expect(oncancel).toHaveBeenCalledTimes(4);
  });
});

describe("PromptDialog choices", () => {
  const choices = [
    { value: "one", label: "One" },
    { value: "two", label: "Two" },
    { value: "three", label: "Three" },
  ];
  const selects = (): HTMLSelectElement[] => [...target.querySelectorAll("select")];
  const options = (select: HTMLSelectElement | undefined): string[] =>
    [...(select?.querySelectorAll("option") ?? [])].map((option) => option.textContent.trim());

  async function choose(index: number, value: string): Promise<void> {
    const select = selects()[index];
    if (!select) throw new Error("no select");
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    flushSync();
  }

  it("shows a labelled dropdown of the choices instead of a text input", () => {
    render([field("a", { choices })]);
    expect(inputs()).toHaveLength(0);
    const select = selects()[0];
    expect(options(select)).toEqual(["One", "Two", "Three"]);
    expect(select?.getAttribute("aria-required")).toBe("true");
    expect(target.querySelector("label")?.getAttribute("for")).toBe(select?.id);
    expect(target.querySelector("label")?.textContent.trim()).toBe("A");
    expect(select?.hasAttribute("autofocus")).toBe(true);
  });

  it("starts a required dropdown on its default", () => {
    render([field("a", { choices, default: "two" })]);
    expect(selects()[0]?.value).toBe("two");
  });

  it("starts a required dropdown without a default on the first choice", () => {
    render([field("a", { choices })]);
    expect(selects()[0]?.value).toBe("one");
  });

  it("offers a blank first option when optional, and starts on it", async () => {
    const onsubmit = vi.fn();
    render([field("a", { choices, required: false })], onsubmit);
    expect(options(selects()[0])).toEqual(["", "One", "Two", "Three"]);
    expect(selects()[0]?.value).toBe("");
    expect(selects()[0]?.getAttribute("aria-required")).toBe("false");
    expect(target.querySelector("label")?.textContent.trim()).toBe("A (optional)");
    expect(ok().disabled).toBe(false);
    await submit();
    expect(onsubmit).toHaveBeenCalledWith([""]);
  });

  it("starts on the shown tab when the field asks for it", () => {
    render(
      [field("a", { choices, default: "one", defaultSelectedTab: true })],
      vi.fn(),
      vi.fn(),
      "three",
    );
    expect(selects()[0]?.value).toBe("three");
  });

  it("starts on the default when the shown tab is not a choice", () => {
    render(
      [field("a", { choices, default: "two", defaultSelectedTab: true })],
      vi.fn(),
      vi.fn(),
      "other",
    );
    expect(selects()[0]?.value).toBe("two");
  });

  it("submits the chosen value, mixed with a text field", async () => {
    const onsubmit = vi.fn();
    render([field("a", { choices }), field("b")], onsubmit);
    await choose(0, "three");
    await type(0, "typed");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith(["three", "typed"]);
  });

  it("keeps the gap rule for an optional dropdown before a filled field", async () => {
    render([field("a", { choices, required: false }), field("b", { required: false })]);
    await type(0, "x");
    expect(ok().disabled).toBe(true);
    expect(target.querySelector(".note")?.textContent).toContain("empty field");
    await choose(0, "two");
    expect(ok().disabled).toBe(false);
  });
});

describe("PromptDialog default_from", () => {
  const choices = [
    { value: "one", label: "One", fill: "First" },
    { value: "two", label: "Two", fill: "" },
    { value: "three", label: "Three" },
  ];
  const source = (extra: Partial<PromptField> = {}): PromptField =>
    field("tab", { choices, ...extra });
  const dependent = (extra: Partial<PromptField> = {}): PromptField =>
    field("label", { defaultFrom: "tab", ...extra });
  const select = (): HTMLSelectElement => {
    const found = target.querySelector("select");
    if (!found) throw new Error("no select");
    return found;
  };

  async function choose(value: string): Promise<void> {
    select().value = value;
    select().dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    flushSync();
  }

  it("starts the text field on the first choice's fill", () => {
    render([source(), dependent()]);
    expect(inputs()[0]?.value).toBe("First");
  });

  it("starts on the label when the choice has no fill", () => {
    render([source({ default: "three" }), dependent()]);
    expect(inputs()[0]?.value).toBe("Three");
  });

  it("starts on the shown tab's fill", () => {
    render([source({ defaultSelectedTab: true }), dependent()], vi.fn(), vi.fn(), "three");
    expect(select().value).toBe("three");
    expect(inputs()[0]?.value).toBe("Three");
  });

  it("follows a later pick until the user types", async () => {
    render([source(), dependent()]);
    await choose("three");
    expect(inputs()[0]?.value).toBe("Three");
    await type(0, "mine");
    await choose("one");
    expect(inputs()[0]?.value).toBe("mine");
  });

  it("keeps the typed text even when it is edited back to the fill", async () => {
    render([source(), dependent()]);
    await type(0, "First");
    await choose("three");
    expect(inputs()[0]?.value).toBe("First");
  });

  it("feeds several dependents from one pick", async () => {
    render([source(), dependent(), dependent({ name: "other" })]);
    await choose("three");
    expect(inputs().map((input) => input.value)).toEqual(["Three", "Three"]);
  });

  it("disables OK for a required dependent whose fill is empty, enables it for an optional one", async () => {
    render([source({ default: "two" }), dependent()]);
    expect(inputs()[0]?.value).toBe("");
    expect(ok().disabled).toBe(true);
    unmountApp();
    render([source({ default: "two" }), dependent({ required: false })]);
    expect(ok().disabled).toBe(false);
  });

  it("submits the pick and the filled text", async () => {
    const onsubmit = vi.fn();
    render([source(), dependent()], onsubmit);
    await choose("three");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith(["three", "Three"]);
  });

  it("blanks an unedited dependent when an optional source goes blank", async () => {
    render([source({ required: false, default: "one" }), dependent({ required: false })]);
    expect(inputs()[0]?.value).toBe("First");
    await choose("");
    expect(inputs()[0]?.value).toBe("");
  });
});

describe("PromptDialog multiple field", () => {
  const choices = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" },
    { value: "c", label: "Gamma" },
  ];
  const multi = (extra: Partial<PromptField> = {}): PromptField =>
    field("ch", { label: "Channels", choices, multiple: true, defaultTicks: ["a", "c"], ...extra });
  const source = (): PromptField =>
    field("tab", {
      choices: [
        { value: "all", label: "All tabs", fillTicks: ["a", "b", "c"] },
        { value: "one", label: "One tab", fillTicks: ["b"] },
        { value: "none", label: "No tab", fillTicks: [] },
      ],
    });
  const from = (extra: Partial<PromptField> = {}): PromptField =>
    multi({ defaultFrom: "tab", defaultTicks: undefined, ...extra });
  const boxes = (): HTMLInputElement[] => [
    ...target.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  const state = (): boolean[] => boxes().map((box) => box.checked);
  const button = (name: string): HTMLButtonElement => {
    const found = [...target.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
    if (!found) throw new Error(`no ${name}`);
    return found;
  };

  async function click(element: HTMLElement): Promise<void> {
    element.click();
    await tick();
    flushSync();
  }

  async function pick(value: string): Promise<void> {
    const select = target.querySelector("select");
    if (!select) throw new Error("no select");
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    flushSync();
  }

  it("shows a fieldset named by a legend with one labelled checkbox per choice", () => {
    render([multi()]);
    const group = target.querySelector("fieldset");
    expect(group?.querySelector("legend")?.textContent).toBe("Channels");
    expect(boxes()).toHaveLength(3);
    expect(boxes().map((box) => box.closest("label")?.textContent.trim())).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
    ]);
    expect(group?.hasAttribute("aria-required")).toBe(false);
    expect(target.querySelector("select")).toBeNull();
  });

  it("marks an optional multiple field in its legend", () => {
    render([multi({ required: false })]);
    expect(target.querySelector("legend")?.textContent).toBe("Channels (optional)");
  });

  it("starts the boxes on the default ticks", () => {
    render([multi()]);
    expect(state()).toEqual([true, false, true]);
  });

  it("sends the ticked choices in choice order, after the earlier fields", async () => {
    const onsubmit = vi.fn();
    render([field("t"), multi()], onsubmit);
    await type(0, "x");
    await click(boxes()[1] as HTMLElement);
    await click(boxes()[0] as HTMLElement);
    expect(state()).toEqual([false, true, true]);
    await submit();
    expect(onsubmit).toHaveBeenCalledWith(["x", "b", "c"]);
  });

  it("appends nothing when an optional multiple field has nothing ticked", async () => {
    const onsubmit = vi.fn();
    render([multi({ required: false, defaultTicks: [] })], onsubmit);
    expect(ok().disabled).toBe(false);
    await submit();
    expect(onsubmit).toHaveBeenCalledWith([]);
  });

  it("needs a tick when the field is required", async () => {
    const onsubmit = vi.fn();
    render([multi({ defaultTicks: ["b"] })], onsubmit);
    expect(ok().disabled).toBe(false);
    await click(boxes()[1] as HTMLElement);
    expect(ok().disabled).toBe(true);
    await submit();
    expect(onsubmit).not.toHaveBeenCalled();
    await click(boxes()[2] as HTMLElement);
    expect(ok().disabled).toBe(false);
  });

  it("ticks every box with All and none with None", async () => {
    render([multi()]);
    expect(button("All").type).toBe("button");
    await click(button("All"));
    expect(state()).toEqual([true, true, true]);
    await click(button("None"));
    expect(state()).toEqual([false, false, false]);
    expect(ok().disabled).toBe(true);
  });

  it("starts on the first source choice's fill and follows the pick until a tick is edited", async () => {
    render([source(), from()]);
    expect(state()).toEqual([true, true, true]);
    await pick("one");
    expect(state()).toEqual([false, true, false]);
    await pick("none");
    expect(state()).toEqual([false, false, false]);
    await click(boxes()[0] as HTMLElement);
    await pick("all");
    expect(state()).toEqual([true, false, false]);
  });

  it("stops following the pick after All or None", async () => {
    render([source(), from()]);
    await click(button("None"));
    await pick("one");
    expect(state()).toEqual([false, false, false]);
  });

  it("submits the source pick then the ticked values", async () => {
    const onsubmit = vi.fn();
    render([source(), from()], onsubmit);
    await pick("one");
    await submit();
    expect(onsubmit).toHaveBeenCalledWith(["one", "b"]);
  });

  it("shows the gap note when a blank optional field sits before ticked boxes", () => {
    render([field("t", { required: false }), multi()]);
    expect(ok().disabled).toBe(true);
    expect(target.querySelector(".note")?.textContent).toContain("empty field");
  });

  describe("per-choice options", () => {
    const optSource = (): PromptField =>
      field("tab", {
        choices: [
          { value: "all", label: "All tabs", fillTicks: ["a", "b", "c"] },
          { value: "ac", label: "Tabs AC", fillTicks: ["c"], options: ["a", "c"] },
          { value: "b", label: "Tab B", options: ["b"] },
          { value: "none", label: "No tab", fillTicks: [], options: [] },
        ],
      });
    const labels = (): string[] =>
      boxes().map((box) => box.closest("label")?.textContent.trim() ?? "");

    it("lists only the picked choice's subset and ticks its fill", async () => {
      render([optSource(), from()]);
      expect(labels()).toEqual(["Alpha", "Beta", "Gamma"]);
      await pick("ac");
      expect(labels()).toEqual(["Alpha", "Gamma"]);
      expect(state()).toEqual([false, true]);
      await pick("b");
      expect(labels()).toEqual(["Beta"]);
      await pick("all");
      expect(labels()).toEqual(["Alpha", "Beta", "Gamma"]);
    });

    it("does not carry a hidden tick over after a tick edit", async () => {
      render([optSource(), from()]);
      await click(boxes()[1] as HTMLElement);
      expect(state()).toEqual([true, false, true]);
      await pick("b");
      expect(labels()).toEqual(["Beta"]);
      expect(state()).toEqual([false]);
      await pick("all");
      expect(state()).toEqual([false, false, false]);
    });

    it("ticks only the listed boxes with All", async () => {
      render([optSource(), from()]);
      await pick("ac");
      await click(button("All"));
      expect(state()).toEqual([true, true]);
      await pick("all");
      expect(state()).toEqual([true, false, true]);
    });

    it("sends only the listed ticks", async () => {
      const onsubmit = vi.fn();
      render([optSource(), from()], onsubmit);
      await click(boxes()[0] as HTMLElement);
      await pick("ac");
      await click(boxes()[0] as HTMLElement);
      await submit();
      expect(onsubmit).toHaveBeenCalledWith(["ac", "a", "c"]);
    });

    it("shows a note and no boxes for empty options", async () => {
      render([optSource(), from({ required: false })]);
      await pick("none");
      expect(boxes()).toHaveLength(0);
      expect(target.querySelector(".note")?.textContent).toContain("Nothing to choose");
      expect(ok().disabled).toBe(false);
    });

    it("blocks a required field with empty options", async () => {
      render([optSource(), from()]);
      await pick("none");
      expect(ok().disabled).toBe(true);
    });
  });
});

describe("PromptDialog colour field", () => {
  const colour = (extra: Partial<PromptField> = {}): PromptField =>
    field("c", { label: "Colour", kind: "colour", default: "@R", ...extra });
  const radios = (): HTMLInputElement[] => [
    ...target.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ];
  const radio = (name: string): HTMLInputElement => {
    const found = radios().find((entry) => entry.getAttribute("aria-label") === name);
    if (!found) throw new Error(`no ${name}`);
    return found;
  };
  const checked = (): string[] =>
    radios()
      .filter((entry) => entry.checked)
      .map((entry) => entry.getAttribute("aria-label") ?? "");

  async function settle(): Promise<void> {
    await tick();
    flushSync();
  }

  async function arrow(from: HTMLInputElement, key: string): Promise<void> {
    from.focus();
    from.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    await settle();
  }

  it("shows a fieldset named by the label with 16 basic and 256 grid radios", () => {
    render([colour()]);
    expect(target.querySelector("fieldset legend")?.textContent).toBe("Colour");
    expect(target.querySelector("label")).toBeNull();
    expect(radios()).toHaveLength(16 + 256);
    expect(radio("Grey (@D)")).toBeTruthy();
    expect(radio("Colour 196 (@x196)")).toBeTruthy();
  });

  it("checks the default in the basic group only, and shows its name", () => {
    render([colour()]);
    expect(checked()).toEqual(["Bright red (@R)"]);
    expect(target.querySelector("output")?.textContent).toBe("Bright red (@R)");
  });

  it("checks a grid default in the grid group", () => {
    render([colour({ default: "@x214" })]);
    expect(checked()).toEqual(["Colour 214 (@x214)"]);
  });

  it("moves 16 on ArrowDown and ArrowUp in the grid, and to the ends on Home and End", async () => {
    render([colour({ default: "@x100" })]);
    await arrow(radio("Colour 100 (@x100)"), "ArrowDown");
    expect(checked()).toEqual(["Colour 116 (@x116)"]);
    expect(document.activeElement).toBe(radio("Colour 116 (@x116)"));
    await arrow(radio("Colour 116 (@x116)"), "ArrowUp");
    await arrow(radio("Colour 100 (@x100)"), "ArrowUp");
    expect(checked()).toEqual(["Colour 84 (@x084)"]);
    await arrow(radio("Colour 84 (@x084)"), "Home");
    expect(checked()).toEqual(["Colour 0 (@x000)"]);
    await arrow(radio("Colour 0 (@x000)"), "End");
    expect(checked()).toEqual(["Colour 255 (@x255)"]);
  });

  it("sends the picked code in field order with a text field", async () => {
    const onsubmit = vi.fn();
    render([field("who"), colour()], onsubmit);
    const text = inputs().find((entry) => entry.type === "text");
    if (!text) throw new Error("no text");
    text.value = "bob";
    text.dispatchEvent(new Event("input", { bubbles: true }));
    radio("Colour 196 (@x196)").click();
    await settle();
    ok().click();
    await settle();
    expect(onsubmit).toHaveBeenCalledWith(["bob", "@x196"]);
  });

  it("sends the default when nothing is picked", async () => {
    const onsubmit = vi.fn();
    render([colour()], onsubmit);
    ok().click();
    await settle();
    expect(onsubmit).toHaveBeenCalledWith(["@R"]);
  });

  it("follows the source choice until a colour is picked", async () => {
    const source = field("tab", {
      choices: [
        { value: "chat", label: "Chat", fill: "@g" },
        { value: "say", label: "Say", fill: "@x214" },
      ],
    });
    render([source, colour({ default: undefined, defaultFrom: "tab" })]);
    expect(checked()).toEqual(["Green (@g)"]);
    const select = target.querySelector("select");
    if (!select) throw new Error("no select");
    const choose = async (value: string): Promise<void> => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await settle();
    };
    await choose("say");
    expect(checked()).toEqual(["Colour 214 (@x214)"]);
    radio("Bright red (@R)").click();
    await settle();
    await choose("chat");
    expect(checked()).toEqual(["Bright red (@R)"]);
  });
});
