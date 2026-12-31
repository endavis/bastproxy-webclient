// Shared fixtures for the RoomMap tests: a small map, a mocked proxy and event helpers.

import { flushSync, tick } from "svelte";
import { vi, type Mock } from "vitest";

import { RequestError } from "../../protocol/connection";
import { parseLocalMap, type LocalMapData } from "../localMap";

export function buildMap(current = "1"): LocalMapData {
  const built = parseLocalMap({
    uid: current,
    colors: { road: "#336699" },
    rooms: [
      {
        uid: "1",
        name: "Square",
        terrain: "road",
        pos: { x: 0, y: 0, z: 0 },
        exits: [{ dir: "e", touid: "2", unexplored: false }],
      },
      { uid: "2", name: "Lane", terrain: "road", pos: { x: 1, y: 0, z: 0 }, exits: [] },
      { uid: "3", name: "Far", terrain: "road", pos: { x: 9, y: 0, z: 0 }, exits: [] },
    ],
  });
  if (built === null) throw new Error("not a map");
  return built;
}

export type Replies = Record<string, unknown>;

type Request = (name: string, data?: Record<string, unknown>) => Promise<unknown>;
export type RequestMock = Mock<Request>;

/** A request function that answers by name: an Error value in `replies` is thrown. */
export function proxy(replies: Replies = {}): RequestMock {
  return vi.fn<Request>((name) => {
    const short = name.replace("client.mapper.", "");
    const reply = replies[short];
    if (reply instanceof Error) return Promise.reject(reply);
    if (short === "actions" && reply === undefined) return Promise.resolve({ actions: [] });
    return Promise.resolve(reply ?? { message: "ok", uid: "1", stopped: [], note: null });
  });
}

export const refused = (code: string, message: string): RequestError =>
  new RequestError(code, message);

export async function settle(): Promise<void> {
  await tick();
  await tick();
  flushSync();
}

export function roomShape(root: Element, uid: string): Element {
  for (const group of root.querySelectorAll("g.room")) {
    if (group.getAttribute("data-uid") === uid) {
      const found = group.querySelector("rect");
      if (found) return found;
    }
  }
  throw new Error(`no room ${uid}`);
}

export function pointer(target: Element, type: string, init: PointerEventInit = {}): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: "mouse",
      ...init,
    }),
  );
}

/** A press, release and click of the primary button. */
export async function tap(target: Element, init: MouseEventInit = {}): Promise<void> {
  pointer(target, "pointerdown", init);
  pointer(target, "pointerup", init);
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
  await settle();
}

export async function rightClick(target: Element, x = 10, y = 20): Promise<void> {
  pointer(target, "pointerdown", { button: 2 });
  target.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: x,
      clientY: y,
    }),
  );
  await settle();
}

export async function key(
  target: Element,
  name: string,
  init: KeyboardEventInit = {},
): Promise<void> {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init }),
  );
  await settle();
}
