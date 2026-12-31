import { flushSync, mount, tick, unmount, type ComponentProps } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubDialog } from "../view/testing/promptHost";
import type { FormModel } from "./actions";
import RoomFormDialog from "./RoomFormDialog.svelte";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
const onfields = vi.fn<(model: FormModel) => void>();
const onselect = vi.fn<(model: FormModel, index: number) => FormModel | null>();
const onclose = vi.fn();

const model: FormModel = {
  fields: [
    { name: "exit", type: "exit", label: "Exit", required: true, choices: ["n", "e"] },
    { name: "level", type: "int", label: "Level", required: true, min: 1, max: 9 },
    { name: "text", type: "text", label: "Text", required: false },
    { name: "lit", type: "bool", label: "Lit", required: false },
  ],
  values: ["n", "", "", null],
};

function render(props: Partial<ComponentProps<typeof RoomFormDialog>> = {}): void {
  app = mount(RoomFormDialog, {
    target,
    props: { title: "Set sign", submitLabel: "Run", model, onfields, onselect, onclose, ...props },
  });
  flushSync();
}

const input = (label: string): HTMLInputElement => {
  const found = [...target.querySelectorAll("label")].find((l) => l.textContent.trim() === label);
  const control = found?.htmlFor
    ? target.querySelector(`#${found.htmlFor}`)
    : found?.querySelector("input");
  if (!(control instanceof HTMLInputElement)) throw new Error(`no ${label}`);
  return control;
};

async function type(control: HTMLInputElement, text: string): Promise<void> {
  control.value = text;
  control.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
}

async function submit(): Promise<void> {
  target
    .querySelector("form")
    ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await tick();
  flushSync();
}

beforeEach(() => {
  onfields.mockReset();
  onselect.mockReset();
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

describe("RoomFormDialog fields", () => {
  it("draws each type: a select, numeric and plain text inputs and a checkbox", () => {
    render();
    expect(target.querySelector("select")?.value).toBe("n");
    expect([...target.querySelectorAll("option")].map((o) => o.value)).toEqual(["n", "e"]);
    expect(input("Level").getAttribute("inputmode")).toBe("numeric");
    expect(input("Text").getAttribute("inputmode")).toBe("text");
    expect(input("Lit").type).toBe("checkbox");
    expect(target.querySelector("textarea")).toBeNull();
  });

  it("starts in the first field", () => {
    render();
    expect(document.activeElement).toBe(target.querySelector("select"));
  });

  it("submits the typed values once they pass", async () => {
    render();
    await type(input("Level"), "4");
    await type(input("Text"), "hi");
    const box = input("Lit");
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await submit();
    expect(onfields).toHaveBeenCalledExactlyOnceWith({
      fields: model.fields,
      values: ["n", "4", "hi", true],
    });
  });

  it("shows a problem inline and sends nothing, then clears it on the next edit", async () => {
    render();
    await type(input("Level"), "10");
    await submit();
    expect(onfields).not.toHaveBeenCalled();
    expect(target.querySelector('[role="alert"]')?.textContent).toBe(
      "Level must be a whole number from 1 to 9.",
    );
    await type(input("Level"), "9");
    expect(target.querySelector('[role="alert"]')).toBeNull();
  });

  it("replaces the fields and values when the select's callback returns a model", async () => {
    onselect.mockReturnValue({
      fields: model.fields.map((field) => ({ ...field })),
      values: ["e", "7", "east", true],
    });
    render();
    const select = target.querySelector("select");
    if (!select) throw new Error("no select");
    select.value = "e";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    flushSync();
    expect(onselect.mock.calls[0]?.[1]).toBe(0);
    expect(onselect.mock.calls[0]?.[0].values[0]).toBe("e");
    expect(select.value).toBe("e");
    expect(input("Level").value).toBe("7");
    expect(input("Text").value).toBe("east");
    expect(input("Lit").checked).toBe(true);
  });

  it("keeps the other values when the callback returns null", async () => {
    onselect.mockReturnValue(null);
    render();
    await type(input("Level"), "3");
    const select = target.querySelector("select");
    if (!select) throw new Error("no select");
    select.value = "e";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    expect(input("Level").value).toBe("3");
  });

  it("shows the error and the hint, and keeps what was typed while busy", async () => {
    render({ error: "refused <b>x</b>", hint: "A hint." });
    await type(input("Level"), "5");
    expect(target.querySelector('[role="alert"]')?.textContent).toBe("refused <b>x</b>");
    expect(target.querySelector(".note")?.textContent).toBe("A hint.");
    expect(input("Level").value).toBe("5");
  });

  it("does not submit while busy", async () => {
    render({ busy: true });
    await type(input("Level"), "5");
    await submit();
    expect(onfields).not.toHaveBeenCalled();
  });
});

describe("RoomFormDialog confirmation", () => {
  it("has no field, starts on Cancel and submits the empty form", async () => {
    render({ model: { fields: [], values: [] }, hint: "Sure?", submitLabel: "Delete" });
    expect(target.querySelector("input, select, textarea")).toBeNull();
    const cancel = [...target.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Cancel",
    );
    expect(document.activeElement).toBe(cancel);
    await submit();
    expect(onfields).toHaveBeenCalledExactlyOnceWith({ fields: [], values: [] });
  });
});
