import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PromptField } from "./model";
import { askPrompt } from "./prompt";
import {
  cancelPrompt,
  fillPrompt,
  mountPromptHost,
  openedPrompt,
  promptDialog,
  stubDialog,
  submitPrompt,
} from "./testing/promptHost";

const field = (name: string, required = true): PromptField => ({ name, label: name, required });

let unstub: () => void;
let unmountHost: (() => void) | undefined;

beforeEach(() => {
  unstub = stubDialog();
  unmountHost = mountPromptHost();
});

afterEach(() => {
  unmountHost?.();
  unmountHost = undefined;
  unstub();
});

describe("PromptHost", () => {
  it("shows a request and resolves it with the typed values on OK", async () => {
    const answer = askPrompt("Ask", "#bp.x", [field("a"), field("b", false)]);
    await openedPrompt();
    expect(document.querySelector("dialog h2")?.textContent).toBe("Ask");
    await fillPrompt(["one"]);
    await submitPrompt();
    expect(await answer).toEqual(["one", ""]);
    expect(promptDialog()).toBeNull();
  });

  it("resolves null on Cancel and closes the dialog", async () => {
    const answer = askPrompt("Ask", "#bp.x", [field("a")]);
    await openedPrompt();
    await cancelPrompt();
    expect(await answer).toBeNull();
    expect(promptDialog()).toBeNull();
  });

  it("resolves null on Escape (the dialog's native close)", async () => {
    const answer = askPrompt("Ask", "#bp.x", [field("a")]);
    const dialog = await openedPrompt();
    dialog.close();
    expect(await answer).toBeNull();
  });

  it("replaces a request still showing and resolves it to null", async () => {
    const first = askPrompt("One", "h", [field("a")]);
    await openedPrompt();
    const second = askPrompt("Two", "h", [field("a")]);
    expect(await first).toBeNull();
    await vi.waitFor(() => {
      expect(document.querySelector("dialog h2")?.textContent).toBe("Two");
    });
    await fillPrompt(["y"]);
    await submitPrompt();
    expect(await second).toEqual(["y"]);
  });

  it("resolves a pending request to null when the host unmounts", async () => {
    const answer = askPrompt("Ask", "h", [field("a")]);
    await openedPrompt();
    unmountHost?.();
    unmountHost = undefined;
    expect(await answer).toBeNull();
  });
});
