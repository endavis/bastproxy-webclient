import { flushSync, mount, tick, unmount } from "svelte";
import { writable } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keepFocus } from "../terminal/focus";
import { stubDialog } from "../view/testing/promptHost";
import { parseLocalMap, type LocalMapData } from "./localMap";
import RoomMap from "./RoomMap.svelte";
import {
  proxy,
  refused,
  rightClick,
  roomShape,
  settle,
  type Replies,
  type RequestMock,
} from "./testing/roomMap";

let target: HTMLDivElement;
let app: ReturnType<typeof mount> | undefined;
let unstub: () => void;
let request: RequestMock;
let input: HTMLInputElement;
let detachInput: () => void;

function editMap(flags: string[] = []): LocalMapData {
  const built = parseLocalMap({
    uid: "1",
    colors: { road: "#336699" },
    rooms: [
      {
        uid: "1",
        name: "Square",
        terrain: "road",
        pos: { x: 0, y: 0, z: 0 },
        flags,
        exits: [
          { dir: "n", touid: "2", unexplored: false },
          { dir: "cave", touid: "3", unexplored: false },
          { dir: "w", touid: "-1", unexplored: true },
        ],
      },
      { uid: "2", name: "Lane", terrain: "road", pos: { x: 1, y: 0, z: 0 }, exits: [] },
      { uid: "3", name: "Den", terrain: "road", pos: { x: 2, y: 0, z: 0 }, exits: [] },
    ],
  });
  if (built === null) throw new Error("not a map");
  return built;
}

function render(replies: Replies = {}, map: LocalMapData = editMap()): void {
  request = proxy(replies);
  mountMap(map);
}

function mountMap(map: LocalMapData): void {
  app = mount(RoomMap, {
    target,
    props: { map, source: { request, state: writable({ viewOnly: false }) } },
  });
  flushSync();
}

const labels = (): string[] =>
  [...document.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]')].map((item) =>
    item.textContent.trim(),
  );
const dialog = (): HTMLDialogElement | null => document.querySelector("dialog[open]");
const status = (): string => target.querySelector('[role="status"]')?.textContent ?? "";
const alertText = (): string => target.querySelector('[role="alert"]')?.textContent ?? "";
const dialogAlert = (): string => dialog()?.querySelector('[role="alert"]')?.textContent ?? "";
const sent = (name: string): unknown[][] =>
  request.mock.calls.filter((call) => call[0] === `client.mapper.${name}`);

function item(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')].find(
    (button) => button.textContent.trim() === label,
  );
  if (!found) throw new Error(`no item ${label}`);
  return found;
}

async function choose(...path: string[]): Promise<void> {
  for (const label of path) {
    item(label).click();
    await settle();
  }
}

async function openMenu(uid = "1"): Promise<void> {
  await rightClick(roomShape(target, uid));
}

function control(label: string): HTMLInputElement | HTMLSelectElement {
  const found = [...(dialog()?.querySelectorAll("label") ?? [])].find(
    (candidate) => candidate.textContent.trim() === label,
  );
  const element = found?.htmlFor
    ? dialog()?.querySelector(`#${found.htmlFor}`)
    : found?.querySelector("input");
  if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement)) {
    throw new Error(`no field ${label}`);
  }
  return element;
}

async function fill(label: string, text: string): Promise<void> {
  const field = control(label);
  field.value = text;
  field.dispatchEvent(
    new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
  );
  await settle();
}

async function tick2(label: string, on: boolean): Promise<void> {
  const box = control(label);
  if (!(box instanceof HTMLInputElement)) throw new Error("not a box");
  box.checked = on;
  box.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

async function submit(): Promise<void> {
  dialog()
    ?.querySelector("form")
    ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await settle();
}

function press(button: string): void {
  const found = [...(dialog()?.querySelectorAll("button") ?? [])].find(
    (candidate) => candidate.textContent.trim() === button,
  );
  if (!found) throw new Error(`no button ${button}`);
  found.click();
}

beforeEach(() => {
  unstub = stubDialog();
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

const NAMES = {
  edit: [
    "Change exit destination",
    "Rename custom exit",
    "Ignore exit mismatches here",
    "Delete exit",
    "Delete room...",
  ],
};

describe("RoomMap actions request", () => {
  it("asks for the room's actions each time the menu opens", async () => {
    render();
    await openMenu("1");
    expect(sent("actions")).toEqual([["client.mapper.actions", { uid: "1" }]]);
    document
      .querySelector('[role="menu"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();
    await openMenu("2");
    expect(sent("actions")[1]).toEqual(["client.mapper.actions", { uid: "2" }]);
  });

  it("adds the edit entries when the proxy answers", async () => {
    render();
    await openMenu();
    expect(labels()).toEqual([
      "Go here",
      "Walk here",
      "Stop",
      "Room details...",
      "Edit note...",
      ...NAMES.edit,
    ]);
  });

  it.each(["unknown_request", "view_only"])(
    "adds nothing and shows nothing on %s",
    async (code) => {
      render({ actions: refused(code, "nope") });
      await openMenu();
      expect(labels()).toEqual(["Go here", "Walk here", "Stop", "Room details...", "Edit note..."]);
      expect(status()).toBe("");
      expect(alertText()).toBe("");
    },
  );

  it("shows another failure's message and adds nothing", async () => {
    render({ actions: refused("timeout", "The proxy did not answer <b>in time</b>") });
    await openMenu();
    expect(labels()).toHaveLength(5);
    expect(alertText()).toBe("The proxy did not answer <b>in time</b>");
    expect(target.querySelector('[role="alert"] b')).toBeNull();
  });

  it("shows a reply that is not a list as a failure", async () => {
    render({ actions: { actions: "no" } });
    await openMenu();
    expect(labels()).toHaveLength(5);
    expect(alertText()).toContain("not understood");
  });

  it("ignores a late reply for an earlier menu", async () => {
    const waiting: ((value: unknown) => void)[] = [];
    request = vi.fn((name: string) =>
      name === "client.mapper.actions"
        ? new Promise((resolve) => {
            waiting.push(resolve);
          })
        : Promise.resolve({}),
    );
    mountMap(editMap());
    await openMenu("1");
    document
      .querySelector('[role="menu"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();
    await openMenu("2");
    waiting[0]?.({ actions: [{ name: "stale", label: "Stale action", args: [] }] });
    await settle();
    expect(labels()).toHaveLength(5);
    waiting[1]?.({ actions: [{ name: "fresh", label: "Fresh action", args: [] }] });
    await settle();
    expect(labels()).toContain("Fresh action");
    expect(labels()).not.toContain("Stale action");
  });

  it("ignores a late failure for a menu that is gone", async () => {
    let reject: (reason: unknown) => void = () => undefined;
    request = vi.fn(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    mountMap(editMap());
    await openMenu();
    document
      .querySelector('[role="menu"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();
    reject(refused("timeout", "late"));
    await settle();
    expect(alertText()).toBe("");
  });
});

describe("RoomMap edit entries", () => {
  it("changes where an exit leads", async () => {
    render({ exitchange: { message: "Exit n now leads to 3." } });
    await openMenu();
    await choose("Change exit destination", "n -> 2");
    expect(dialog()?.querySelector("h2")?.textContent).toBe("Exit n of room 1 Square");
    await fill("Destination room number", " 3 ");
    await submit();
    expect(sent("exitchange")).toEqual([
      ["client.mapper.exitchange", { uid: "1", dir: "n", touid: "3" }],
    ]);
    expect(dialog()).toBeNull();
    expect(status()).toBe("Exit n now leads to 3.");
  });

  it("starts the destination on where the exit leads now, empty when unexplored", async () => {
    render();
    await openMenu();
    await choose("Change exit destination", "n -> 2");
    expect(control("Destination room number").value).toBe("2");
    press("Cancel");
    await settle();
    await openMenu();
    await choose("Change exit destination", "w -> unexplored");
    expect(control("Destination room number").value).toBe("");
  });

  it("labels unexplored exits and asks for a destination", async () => {
    render();
    await openMenu();
    await choose("Change exit destination");
    expect(labels()).toContain("w -> unexplored");
    await choose("w -> unexplored");
    await submit();
    expect(sent("exitchange")).toEqual([]);
    expect(dialogAlert()).toBe("Destination room number is required.");
  });

  it("renames a custom exit, starting from its name", async () => {
    render({ exitrename: { message: "Renamed." } });
    await openMenu();
    await choose("Rename custom exit");
    expect(labels().filter((label) => label.includes("->"))).toEqual(["cave -> 3"]);
    await choose("cave -> 3");
    expect(control("New name").value).toBe("cave");
    await fill("New name", "tunnel");
    await submit();
    expect(sent("exitrename")).toEqual([
      ["client.mapper.exitrename", { uid: "1", dir: "cave", new: "tunnel" }],
    ]);
    expect(status()).toBe("Renamed.");
  });

  it("has no rename entry for a room with no custom exit", async () => {
    render();
    await openMenu("2");
    expect(labels()).not.toContain("Rename custom exit");
  });

  it("sends the opposite of the room's ignore state", async () => {
    render();
    await openMenu();
    expect(item("Ignore exit mismatches here").getAttribute("aria-checked")).toBe("false");
    await choose("Ignore exit mismatches here");
    expect(sent("ignoreexits")).toEqual([["client.mapper.ignoreexits", { uid: "1", on: true }]]);
    unmount(app as ReturnType<typeof mount>);
    app = undefined;
    render({}, editMap(["ignoreexits"]));
    await openMenu();
    expect(item("Ignore exit mismatches here").getAttribute("aria-checked")).toBe("true");
    await choose("Ignore exit mismatches here");
    expect(sent("ignoreexits")).toEqual([["client.mapper.ignoreexits", { uid: "1", on: false }]]);
  });

  it("deletes an exit at once, without a confirmation", async () => {
    render({ exitdel: { message: "Exit gone." } });
    await openMenu();
    await choose("Delete exit", "cave -> 3");
    expect(sent("exitdel")).toEqual([["client.mapper.exitdel", { uid: "1", dir: "cave" }]]);
    expect(dialog()).toBeNull();
    expect(status()).toBe("Exit gone.");
  });

  it("shows a failed edit's message as text", async () => {
    render({ exitdel: refused("unknown_exit", "no <i>exit</i>") });
    await openMenu();
    await choose("Delete exit", "n -> 2");
    expect(alertText()).toBe("no <i>exit</i>");
  });

  it("keeps a failed exit change in the dialog with what was typed", async () => {
    render({ exitchange: refused("unknown_room", "no room 99") });
    await openMenu();
    await choose("Change exit destination", "n -> 2");
    await fill("Destination room number", "99");
    await submit();
    expect(dialog()).not.toBeNull();
    expect(control("Destination room number").value).toBe("99");
    expect(dialogAlert()).toBe("no room 99");
  });
});

describe("RoomMap delete room", () => {
  async function openPurge(replies: Replies = {}): Promise<void> {
    render(replies);
    await openMenu();
    await choose("Delete room...");
  }

  it("asks first, naming the room, with the focus on Cancel", async () => {
    await openPurge();
    expect(dialog()?.querySelector("h2")?.textContent).toBe("Delete room 1 Square?");
    expect(document.activeElement?.textContent.trim()).toBe("Cancel");
    expect(sent("purge")).toEqual([]);
  });

  it("sends nothing for Cancel, the close button, Escape or the backdrop", async () => {
    for (const close of [
      () => {
        press("Cancel");
      },
      () => {
        dialog()?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
      },
      () => {
        dialog()?.dispatchEvent(new Event("cancel"));
        dialog()?.close();
      },
      () => {
        dialog()?.click();
      },
    ]) {
      await openPurge();
      close();
      await settle();
      expect(dialog()).toBeNull();
      expect(sent("purge")).toEqual([]);
      if (app) void unmount(app);
      app = undefined;
    }
  });

  it("deletes once on confirm and names the backup", async () => {
    await openPurge({ purge: { uid: "1", backup: "/maps/backup-1.db" } });
    await submit();
    expect(sent("purge")).toEqual([["client.mapper.purge", { uid: "1" }]]);
    expect(dialog()).toBeNull();
    expect(status()).toBe("Room 1 deleted. Backup: /maps/backup-1.db");
  });

  it("keeps the dialog and shows the message when the backup failed", async () => {
    await openPurge({ purge: refused("backup_failed", "No backup, room kept: <b>disk full</b>") });
    await submit();
    expect(dialog()).not.toBeNull();
    expect(dialogAlert()).toBe("No backup, room kept: <b>disk full</b>");
    expect(dialog()?.querySelector("[role=alert] b")).toBeNull();
  });
});

describe("RoomMap plugin actions", () => {
  const setsign = {
    name: "setsign",
    label: "Set sign",
    args: [
      { name: "exit", label: "Exit", type: "exit", required: true },
      { name: "level", label: "Level", type: "int", required: true, min: 1, max: 9 },
      { name: "text", label: "Text", type: "text", required: false },
      { name: "lit", label: "Lit", type: "bool", required: false },
    ],
  };

  async function openAction(action: unknown = setsign, replies: Replies = {}): Promise<void> {
    render({ actions: { actions: [action] }, ...replies });
    await openMenu();
  }

  it("adds the action to the menu by the proxy's label", async () => {
    await openAction();
    expect(labels().at(-1)).toBe("Set sign");
  });

  it("runs an action without arguments at once", async () => {
    await openAction({ name: "ping", label: "Ping", args: [] }, { action: { message: "pong" } });
    await choose("Ping");
    expect(sent("action")).toEqual([
      ["client.mapper.action", { uid: "1", action: "ping", args: {} }],
    ]);
    expect(dialog()).toBeNull();
    expect(status()).toBe("pong");
  });

  it("opens a form and sends typed arguments, an int as a number", async () => {
    await openAction(setsign, { action: { message: "Sign set." } });
    await choose("Set sign");
    expect([...(dialog()?.querySelectorAll("option") ?? [])].map((o) => o.value)).toEqual([
      "n",
      "cave",
      "w",
    ]);
    await fill("Exit", "cave");
    await fill("Level", "4");
    await fill("Text", "<b>hi</b>");
    await tick2("Lit", true);
    await submit();
    expect(sent("action")).toEqual([
      [
        "client.mapper.action",
        {
          uid: "1",
          action: "setsign",
          args: { exit: "cave", level: 4, text: "<b>hi</b>", lit: true },
        },
      ],
    ]);
    expect(status()).toBe("Sign set.");
  });

  it("omits an empty optional text and an untouched optional box", async () => {
    await openAction();
    await choose("Set sign");
    await fill("Level", "2");
    await submit();
    expect(sent("action")[0]?.[1]).toEqual({
      uid: "1",
      action: "setsign",
      args: { exit: "n", level: 2 },
    });
  });

  it("refuses an int out of bounds before sending, and a non-number", async () => {
    await openAction();
    await choose("Set sign");
    for (const bad of ["0", "10", "x", "2.5", ""]) {
      await fill("Level", bad);
      await submit();
      expect(dialogAlert()).toContain("Level");
    }
    expect(sent("action")).toEqual([]);
  });

  it("prefills from the flat shape of current", async () => {
    await openAction({ ...setsign, current: { level: 6, text: "old", lit: true } });
    await choose("Set sign");
    expect(control("Level").value).toBe("6");
    expect(control("Text").value).toBe("old");
    expect((control("Lit") as HTMLInputElement).checked).toBe(true);
  });

  it("prefills per exit, and choosing another exit refills the other fields", async () => {
    await openAction({
      ...setsign,
      current: { n: { level: 2, text: "north" }, cave: { level: 8, text: "cave", lit: true } },
    });
    await choose("Set sign");
    expect(control("Level").value).toBe("2");
    expect(control("Text").value).toBe("north");
    await fill("Exit", "cave");
    expect(control("Level").value).toBe("8");
    expect(control("Text").value).toBe("cave");
    expect((control("Lit") as HTMLInputElement).checked).toBe(true);
    await fill("Exit", "w");
    expect(control("Level").value).toBe("");
    expect(control("Text").value).toBe("");
  });

  it("sends an emptied text that had a value", async () => {
    await openAction({ ...setsign, current: { level: 3, text: "old" } });
    await choose("Set sign");
    await fill("Text", "");
    await submit();
    expect(sent("action")[0]?.[1]).toEqual({
      uid: "1",
      action: "setsign",
      args: { exit: "n", level: 3, text: "" },
    });
  });

  it("shows a refusal in the dialog and keeps the typed values", async () => {
    await openAction(setsign, { action: refused("refused", "Not <b>allowed</b> here") });
    await choose("Set sign");
    await fill("Level", "5");
    await fill("Text", "mine");
    await submit();
    expect(dialog()).not.toBeNull();
    expect(dialogAlert()).toBe("Not <b>allowed</b> here");
    expect(control("Level").value).toBe("5");
    expect(control("Text").value).toBe("mine");
  });

  it("explains an unknown_request on the chosen action", async () => {
    await openAction(setsign, { action: refused("unknown_request", "x") });
    await choose("Set sign");
    await fill("Level", "5");
    await submit();
    expect(dialogAlert()).toBe("The proxy does not support this request.");
  });

  it("sends one request for a double submit", async () => {
    await openAction();
    await choose("Set sign");
    await fill("Level", "5");
    let finish: (value: unknown) => void = () => undefined;
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const form = dialog()?.querySelector("form");
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await settle();
    expect(sent("action")).toHaveLength(1);
    finish({ message: "done" });
    await settle();
    expect(status()).toBe("done");
  });

  it("shows the result on the message line when the dialog was closed meanwhile", async () => {
    await openAction();
    await choose("Set sign");
    await fill("Level", "5");
    let finish: (value: unknown) => void = () => undefined;
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await submit();
    dialog()?.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    await settle();
    expect(dialog()).toBeNull();
    finish({ message: "late result" });
    await tick();
    await settle();
    expect(status()).toBe("late result");
  });

  it("keeps duplicate, very long and built-in labels, and an action named __proto__", async () => {
    const long = "L".repeat(400);
    render({
      actions: {
        actions: [
          { name: "a", label: "Same", args: [] },
          { name: "b", label: "Same", args: [] },
          { name: "c", label: long, args: [] },
          { name: "d", label: "Stop", args: [] },
          { name: "__proto__", label: "Delete room...", args: [] },
        ],
      },
      action: { message: "ran" },
    });
    await openMenu();
    const shown = labels();
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown).toEqual(
      expect.arrayContaining(["Same", "Same (b)", "Stop (d)", "Delete room... (__proto__)"]),
    );
    expect(shown.some((label) => label.length >= 60 && label.startsWith("LLLL"))).toBe(true);
    await choose("Delete room... (__proto__)");
    expect(sent("action")[0]?.[1]).toEqual({ uid: "1", action: "__proto__", args: {} });
    expect(sent("purge")).toEqual([]);
  });

  it("works for exits named __proto__ and constructor", async () => {
    const map = parseLocalMap({
      uid: "1",
      colors: {},
      rooms: [
        {
          uid: "1",
          name: "Odd",
          terrain: "",
          pos: { x: 0, y: 0, z: 0 },
          exits: [
            { dir: "__proto__", touid: "2" },
            { dir: "constructor", touid: "3" },
          ],
        },
      ],
    });
    if (map === null) throw new Error("not a map");
    render({ actions: { actions: [{ ...setsign, current: { constructor: { level: 4 } } }] } }, map);
    await openMenu();
    await choose("Delete exit");
    expect(labels()).toEqual(expect.arrayContaining(["__proto__ -> 2", "constructor -> 3"]));
    await choose("__proto__ -> 2");
    expect(sent("exitdel")[0]?.[1]).toEqual({ uid: "1", dir: "__proto__" });
    await openMenu();
    await choose("Set sign");
    expect(control("Level").value).toBe("");
    await fill("Exit", "constructor");
    expect(control("Level").value).toBe("4");
  });
});
