import { flushSync, mount, unmount } from "svelte";
import { writable, type Writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keepFocus } from "../terminal/focus";
import { stubDialog } from "../view/testing/promptHost";
import RoomMap from "./RoomMap.svelte";
import {
  buildMap,
  key,
  pointer,
  proxy,
  refused,
  type RequestMock,
  rightClick,
  roomShape,
  settle,
  tap,
  type Replies,
} from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
let state: Writable<{ viewOnly: boolean }>;
let request: RequestMock;
let input: HTMLInputElement;
let detachInput: () => void;

function render(replies: Replies = {}): void {
  request = proxy(replies);
  app = mount(RoomMap, { target, props: { map: buildMap(), source: { request, state } } });
  flushSync();
}

const surface = (): HTMLElement => {
  const found = target.querySelector<HTMLElement>('[role="application"]');
  if (!found) throw new Error("no surface");
  return found;
};
const names = (): string[] => request.mock.calls.map((call) => String(call[0]));
/** The requests sent, without the probe for the edit and plugin actions a menu sends as it opens. */
const withoutProbe = (mock: RequestMock): unknown[][] =>
  mock.mock.calls.filter((call) => call[0] !== "client.mapper.actions");
const menu = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="menu"]');

function item(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
    (button) => button.textContent.trim() === label,
  );
  if (!found) throw new Error(`no item ${label}`);
  return found;
}

async function choose(label: string): Promise<void> {
  item(label).click();
  await settle();
}

const dialog = (): HTMLDialogElement | null => document.querySelector("dialog[open]");

beforeEach(() => {
  unstub = stubDialog();
  state = writable({ viewOnly: false });
  target = document.createElement("div");
  document.body.append(target);
  input = document.createElement("input");
  document.body.append(input);
  detachInput = keepFocus(input) ?? (() => undefined);
});

afterEach(() => {
  if (app) void unmount(app);
  app = undefined;
  detachInput();
  input.remove();
  target.remove();
  unstub();
  vi.useRealTimers();
});

describe("RoomMap clicks", () => {
  it("sends goto with the room's uid and shows the proxy's message", async () => {
    render({ goto: { uid: "2", message: "going to 2" } });
    await tap(roomShape(target, "2"));
    expect(request).toHaveBeenCalledExactlyOnceWith("client.mapper.goto", { uid: "2" });
    expect(target.querySelector('[role="status"]')?.textContent).toBe("going to 2");
  });

  it("goes to the current room too", async () => {
    render();
    await tap(roomShape(target, "1"));
    expect(names()).toEqual(["client.mapper.goto"]);
  });

  it("sends nothing for a click on empty space", async () => {
    render();
    await tap(target.querySelector("svg") ?? target);
    expect(request).not.toHaveBeenCalled();
  });

  it("sends nothing for a drag", async () => {
    render();
    const room = roomShape(target, "2");
    pointer(room, "pointerdown", { clientX: 0, clientY: 0 });
    pointer(room, "pointermove", { clientX: 30, clientY: 0 });
    pointer(room, "pointerup");
    room.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await settle();
    expect(request).not.toHaveBeenCalled();
  });

  it("sends only stop for a Ctrl+click on a room or on empty space", async () => {
    render({ stop: { stopped: ["run stopped"] } });
    await tap(roomShape(target, "2"), { ctrlKey: true });
    await tap(target.querySelector("svg") ?? target, { ctrlKey: true });
    expect(names()).toEqual(["client.mapper.stop", "client.mapper.stop"]);
    expect(target.querySelector('[role="status"]')?.textContent).toBe("run stopped");
  });

  it("returns the focus to the input line after a click", async () => {
    render();
    surface().focus();
    await tap(roomShape(target, "2"));
    expect(document.activeElement).toBe(input);
  });

  it("gives a typed key to the input line", async () => {
    render();
    surface().focus();
    surface().dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(document.activeElement).toBe(input);
  });
});

describe("RoomMap errors", () => {
  it("shows a failure's message as text", async () => {
    render({ goto: refused("unknown_room", "no room <b>2</b>") });
    await tap(roomShape(target, "2"));
    const alert = target.querySelector('[role="alert"]');
    expect(alert?.textContent).toBe("no room <b>2</b>");
    expect(alert?.querySelector("b")).toBeNull();
  });

  it("says an old proxy does not support the request", async () => {
    render({ goto: refused("unknown_request", "x") });
    await tap(roomShape(target, "2"));
    expect(target.querySelector('[role="alert"]')?.textContent).toBe(
      "The proxy does not support this request.",
    );
  });

  it("clears the message with the next action and with the close button", async () => {
    render({ goto: refused("error", "failed") });
    await tap(roomShape(target, "2"));
    expect(target.querySelector('[role="alert"]')).not.toBeNull();
    target.querySelector<HTMLButtonElement>('button[aria-label="Dismiss message"]')?.click();
    await settle();
    expect(target.querySelector('[role="alert"]')).toBeNull();
    await tap(roomShape(target, "2"));
    expect(target.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("shows a malformed reply as not understood", async () => {
    render({ goto: { uid: "2" } });
    await tap(roomShape(target, "2"));
    expect(target.querySelector('[role="alert"]')?.textContent).toContain("not understood");
  });
});

describe("RoomMap menu", () => {
  it("opens on a right-click at the pointer, for that room", async () => {
    render();
    await rightClick(roomShape(target, "2"), 50, 60);
    expect(menu()?.getAttribute("aria-label")).toBe("Room actions");
    expect(menu()?.style.left).toBe("50px");
    expect(menu()?.style.top).toBe("60px");
    await choose("Go here");
    expect(withoutProbe(request)).toEqual([["client.mapper.goto", { uid: "2" }]]);
    expect(menu()).toBeNull();
  });

  it("keeps the browser's menu for empty space", async () => {
    render();
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    (target.querySelector("svg") ?? target).dispatchEvent(event);
    await settle();
    expect(event.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
  });

  it("walks, stops and shows the reply of each", async () => {
    render({ walkto: { uid: "2", message: "walking" }, stop: { stopped: [] } });
    await rightClick(roomShape(target, "2"));
    await choose("Walk here");
    expect(request).toHaveBeenLastCalledWith("client.mapper.walkto", { uid: "2" });
    expect(target.querySelector('[role="status"]')?.textContent).toBe("walking");
    await rightClick(roomShape(target, "2"));
    await choose("Stop");
    expect(request).toHaveBeenLastCalledWith("client.mapper.stop", undefined);
  });

  it("opens with the ContextMenu key and Shift+F10 for the cursor's room", async () => {
    render();
    await key(surface(), "ArrowRight");
    await key(surface(), "ContextMenu");
    expect(menu()).not.toBeNull();
    await choose("Go here");
    expect(request).toHaveBeenLastCalledWith("client.mapper.goto", { uid: "2" });
    await key(surface(), "F10", { shiftKey: true });
    expect(menu()).not.toBeNull();
  });

  it("returns the focus to the map after a keyboard-opened menu closes with Escape", async () => {
    render();
    surface().focus();
    await key(surface(), "ContextMenu");
    menu()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(surface());
  });

  it("opens on a long press, and the click after it sends nothing", async () => {
    vi.useFakeTimers();
    render();
    const room = roomShape(target, "2");
    pointer(room, "pointerdown", { pointerType: "touch" });
    vi.advanceTimersByTime(500);
    flushSync();
    pointer(room, "pointerup", { pointerType: "touch" });
    room.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    vi.useRealTimers();
    await settle();
    expect(menu()).not.toBeNull();
    expect(withoutProbe(request)).toEqual([]);
  });

  it("sends no goto for the press that dismisses the menu", async () => {
    render();
    await rightClick(roomShape(target, "2"));
    const room = roomShape(target, "1");
    pointer(room, "pointerdown");
    menu()?.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
    await settle();
    expect(menu()).toBeNull();
    pointer(room, "pointerup");
    room.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await settle();
    expect(withoutProbe(request)).toEqual([]);
  });

  it("closes an open menu when the session turns view-only", async () => {
    render();
    await rightClick(roomShape(target, "2"));
    state.set({ viewOnly: true });
    await settle();
    expect(menu()).toBeNull();
  });
});

describe("RoomMap keyboard", () => {
  it("is one tab stop with a description of its keys", () => {
    render();
    expect(surface().tabIndex).toBe(0);
    expect(surface().getAttribute("aria-label")).toContain("Arrow keys");
  });

  it("moves the cursor with the arrows and Home and goes to it with Enter", async () => {
    render();
    surface().focus();
    await key(surface(), "ArrowRight");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("2");
    expect(target.querySelector('[aria-live="polite"]')?.textContent).toBe("2 Lane");
    await key(surface(), "Enter");
    expect(request).toHaveBeenLastCalledWith("client.mapper.goto", { uid: "2" });
    await key(surface(), "Home");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("1");
    await key(surface(), "Enter", { repeat: true });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not move to a room outside the drawn area", async () => {
    render();
    surface().focus();
    Object.defineProperty(surface(), "clientWidth", { configurable: true, value: 400 });
    Object.defineProperty(surface(), "clientHeight", { configurable: true, value: 300 });
    await key(surface(), "ArrowRight");
    await key(surface(), "ArrowRight");
    expect(target.querySelector("g.room.selected")?.getAttribute("data-uid")).toBe("2");
  });

  it("shows no cursor outline until the map has the focus", async () => {
    render();
    await key(surface(), "ArrowRight");
    expect(target.querySelector("g.room.selected")).toBeNull();
  });
});

describe("RoomMap room details", () => {
  const room = {
    uid: "2",
    name: "Lane",
    note: null,
    exits: [{ dir: "w", touid: "1", name: "<i>Square</i>" }],
  };

  it("shows the room as text without the empty values", async () => {
    render({ room });
    await rightClick(roomShape(target, "2"));
    await choose("Room details...");
    expect(request).toHaveBeenLastCalledWith("client.mapper.room", { uid: "2" });
    const open = dialog();
    expect(open?.textContent).toContain("<i>Square</i>");
    expect(open?.querySelector("i")).toBeNull();
    expect([...(open?.querySelectorAll("dt") ?? [])].map((term) => term.textContent)).not.toContain(
      "note",
    );
  });

  it("closes with the close button and gives the focus back", async () => {
    render({ room });
    await rightClick(roomShape(target, "2"));
    await choose("Room details...");
    dialog()?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    await settle();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(input);
  });

  it("shows a failure on the message line and opens no dialog", async () => {
    render({ room: refused("unknown_room", "gone") });
    await rightClick(roomShape(target, "2"));
    await choose("Room details...");
    expect(dialog()).toBeNull();
    expect(target.querySelector('[role="alert"]')?.textContent).toBe("gone");
  });

  it("sends no goto or stop for clicks and keys inside the dialog", async () => {
    render({ room });
    await rightClick(roomShape(target, "2"));
    await choose("Room details...");
    const calls = request.mock.calls.length;
    const open = dialog();
    open?.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
    open?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    open?.querySelector("dd")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await settle();
    expect(request.mock.calls.length).toBe(calls);
  });
});

describe("RoomMap note", () => {
  async function openNote(replies: Replies): Promise<void> {
    render(replies);
    await rightClick(roomShape(target, "2"));
    await choose("Edit note...");
  }

  const field = (): HTMLTextAreaElement => {
    const found = dialog()?.querySelector("textarea");
    if (!found) throw new Error("no field");
    return found;
  };
  const save = (): HTMLButtonElement => {
    const found = dialog()?.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!found) throw new Error("no save");
    return found;
  };
  async function submitText(text: string): Promise<void> {
    field().value = text;
    field().dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    dialog()
      ?.querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
  }

  it("reads the note first and fills the field with it", async () => {
    await openNote({ note: { uid: "2", note: "Buy a sword." } });
    expect(request).toHaveBeenCalledWith("client.mapper.note", { uid: "2" });
    expect(field().value).toBe("Buy a sword.");
    expect(field().disabled).toBe(false);
  });

  it("keeps the field and Save off until the read succeeds", async () => {
    let answer: (value: unknown) => void = () => undefined;
    render();
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await rightClick(roomShape(target, "2"));
    await choose("Edit note...");
    expect(field().disabled).toBe(true);
    expect(save().disabled).toBe(true);
    answer({ uid: "2", note: null });
    await settle();
    expect(field().disabled).toBe(false);
    expect(save().disabled).toBe(false);
  });

  it("keeps Save off and shows the error when the read fails", async () => {
    await openNote({ note: refused("unknown_room", "no such room") });
    expect(save().disabled).toBe(true);
    expect(field().disabled).toBe(true);
    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toBe("no such room");
  });

  it("saves the text and closes", async () => {
    await openNote({ note: { uid: "2", note: null } });
    await submitText(" new note ");
    expect(request).toHaveBeenLastCalledWith("client.mapper.note", {
      uid: "2",
      text: " new note ",
    });
    expect(dialog()).toBeNull();
    expect(target.querySelector('[role="status"]')?.textContent).toBe("Note saved.");
  });

  it("removes the note with an empty text", async () => {
    await openNote({ note: { uid: "2", note: "old" } });
    await submitText("");
    expect(request).toHaveBeenLastCalledWith("client.mapper.note", { uid: "2", text: "" });
    expect(target.querySelector('[role="status"]')?.textContent).toBe("Note removed.");
  });

  it("keeps the dialog and the typed text when the save fails", async () => {
    await openNote({ note: { uid: "2", note: "old" } });
    request.mockImplementation((name: string, data?: Record<string, unknown>) =>
      data !== undefined && "text" in data
        ? Promise.reject(refused("bad_request", "too <b>long</b>"))
        : Promise.resolve({ uid: "2", note: "old" }),
    );
    await submitText("typed");
    expect(dialog()).not.toBeNull();
    expect(field().value).toBe("typed");
    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toBe("too <b>long</b>");
    expect(save().disabled).toBe(false);
  });

  it("sends one save for a double submit", async () => {
    await openNote({ note: { uid: "2", note: null } });
    let finish: (value: unknown) => void = () => undefined;
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    field().value = "x";
    field().dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    const form = dialog()?.querySelector("form");
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
    expect(
      request.mock.calls.filter((call) => call[1] !== undefined && "text" in (call[1] as object)),
    ).toHaveLength(1);
    finish({ uid: "2", note: "x" });
    await settle();
  });

  it("shows the result of a save on the message line when the dialog was closed meanwhile", async () => {
    await openNote({ note: { uid: "2", note: null } });
    let fail: (reason: unknown) => void = () => undefined;
    request.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await submitText("x");
    dialog()?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    await settle();
    fail(refused("error", "write failed"));
    await settle();
    expect(target.querySelector('[role="alert"]')?.textContent).toBe("write failed");
  });
});

describe("RoomMap view only", () => {
  it("draws the bare map, with no tab stop, click action or menu", async () => {
    state.set({ viewOnly: true });
    render();
    expect(target.querySelector('[role="application"]')).toBeNull();
    expect(target.querySelectorAll("g.room")).toHaveLength(3);
    await tap(roomShape(target, "2"));
    await rightClick(roomShape(target, "2"));
    expect(request).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
  });

  it("closes an open note dialog when the session turns view-only", async () => {
    render({ note: { uid: "2", note: null } });
    await rightClick(roomShape(target, "2"));
    await choose("Edit note...");
    expect(dialog()).not.toBeNull();
    state.set({ viewOnly: true });
    await settle();
    expect(dialog()).toBeNull();
  });
});
