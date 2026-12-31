import { describe, expect, it, vi, type Mock } from "vitest";

import { RequestError } from "../protocol/connection";
import {
  gotoRoom,
  mapErrorText,
  readNote,
  roomDetails,
  stopRun,
  walkToRoom,
  writeNote,
} from "./requests";

type Request = (name: string, data?: Record<string, unknown>) => Promise<unknown>;

function source(reply: unknown): { request: Mock<Request> } {
  return { request: vi.fn<Request>().mockResolvedValue(reply) };
}

describe("map requests", () => {
  it("goto and walkto send the uid and return the message", async () => {
    const goto = source({ uid: "5", message: "going to 5" });
    expect(await gotoRoom(goto, "5")).toBe("going to 5");
    expect(goto.request).toHaveBeenCalledWith("client.mapper.goto", { uid: "5" });
    const walk = source({ uid: "5", message: "walking" });
    expect(await walkToRoom(walk, "5")).toBe("walking");
    expect(walk.request).toHaveBeenCalledWith("client.mapper.walkto", { uid: "5" });
  });

  it("rejects a goto answer without a message", async () => {
    await expect(gotoRoom(source({ uid: "5" }), "5")).rejects.toMatchObject({
      code: "bad_response",
    });
    await expect(gotoRoom(source("yes"), "5")).rejects.toMatchObject({ code: "bad_response" });
  });

  it("stop joins the lines it stopped", async () => {
    const stop = source({ stopped: ["run stopped", "walk stopped"] });
    expect(await stopRun(stop)).toBe("run stopped walk stopped");
    expect(stop.request).toHaveBeenCalledWith("client.mapper.stop", undefined);
    expect(await stopRun(source({ stopped: [] }))).toBe("Stopped.");
    await expect(stopRun(source({ stopped: [1] }))).rejects.toMatchObject({ code: "bad_response" });
    await expect(stopRun(source({}))).rejects.toMatchObject({ code: "bad_response" });
  });

  it("room details returns the room as sent", async () => {
    const room = { uid: "5", name: "Hall", exits: [] };
    const found = source(room);
    expect(await roomDetails(found, "5")).toEqual(room);
    expect(found.request).toHaveBeenCalledWith("client.mapper.room", { uid: "5" });
    await expect(roomDetails(source([]), "5")).rejects.toMatchObject({ code: "bad_response" });
  });

  it("reads a note, or null when there is none", async () => {
    expect(await readNote(source({ uid: "5", note: "hi" }), "5")).toBe("hi");
    expect(await readNote(source({ uid: "5", note: null }), "5")).toBeNull();
    await expect(readNote(source({ uid: "5", note: 3 }), "5")).rejects.toMatchObject({
      code: "bad_response",
    });
  });

  it("writes a note, and says when an empty text removed it", async () => {
    const write = source({ uid: "5", note: "hi" });
    expect(await writeNote(write, "5", "hi")).toBe("Note saved.");
    expect(write.request).toHaveBeenCalledWith("client.mapper.note", { uid: "5", text: "hi" });
    expect(await writeNote(source({ uid: "5", note: null, removed: true }), "5", "")).toBe(
      "Note removed.",
    );
  });
});

describe("mapErrorText", () => {
  it("shows the proxy's message", () => {
    expect(mapErrorText(new RequestError("unknown_room", "no room <b>9</b>"))).toBe(
      "no room <b>9</b>",
    );
  });

  it("says an old proxy does not support the request", () => {
    expect(mapErrorText(new RequestError("unknown_request", "unknown"))).toBe(
      "The proxy does not support this request.",
    );
  });

  it("names the code when the message is empty, and copes with other errors", () => {
    expect(mapErrorText(new RequestError("error", ""))).toBe(
      "The proxy refused the request (error).",
    );
    expect(mapErrorText(new Error("x"))).toBe("The map request failed.");
  });
});
