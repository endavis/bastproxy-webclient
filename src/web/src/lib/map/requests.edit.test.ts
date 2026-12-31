import { describe, expect, it, vi, type Mock } from "vitest";

import {
  changeExit,
  deleteExit,
  listActions,
  purgeRoom,
  renameExit,
  runAction,
  setIgnoreExits,
} from "./requests";

type Request = (name: string, data?: Record<string, unknown>) => Promise<unknown>;

function source(reply: unknown): { request: Mock<Request> } {
  return { request: vi.fn<Request>().mockResolvedValue(reply) };
}

describe("map edit requests", () => {
  it("changeExit sends the uid, direction and destination", async () => {
    const proxy = source({ message: "changed" });
    expect(await changeExit(proxy, "5", "n", "9")).toBe("changed");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.exitchange", {
      uid: "5",
      dir: "n",
      touid: "9",
    });
  });

  it("renameExit sends the new name as `new`", async () => {
    const proxy = source({});
    expect(await renameExit(proxy, "5", "cave", "tunnel")).toBe("Exit renamed.");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.exitrename", {
      uid: "5",
      dir: "cave",
      new: "tunnel",
    });
  });

  it("setIgnoreExits sends the state to set", async () => {
    const proxy = source({});
    await setIgnoreExits(proxy, "5", true);
    await setIgnoreExits(proxy, "5", false);
    expect(proxy.request.mock.calls).toEqual([
      ["client.mapper.ignoreexits", { uid: "5", on: true }],
      ["client.mapper.ignoreexits", { uid: "5", on: false }],
    ]);
  });

  it("deleteExit sends the uid and direction", async () => {
    const proxy = source({ message: "gone" });
    expect(await deleteExit(proxy, "5", "n")).toBe("gone");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.exitdel", { uid: "5", dir: "n" });
  });

  it("purgeRoom names the backup", async () => {
    const proxy = source({ uid: "5", backup: "/data/map-1.db" });
    expect(await purgeRoom(proxy, "5")).toBe("Room 5 deleted. Backup: /data/map-1.db");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.purge", { uid: "5" });
  });

  it("purgeRoom copes with a reply without a backup", async () => {
    expect(await purgeRoom(source({ uid: "5" }), "5")).toBe("Room 5 deleted.");
  });

  it("an edit rejects a reply that is not a record", async () => {
    await expect(deleteExit(source("yes"), "5", "n")).rejects.toMatchObject({
      code: "bad_response",
    });
  });

  it("listActions sends the uid and parses the list", async () => {
    const proxy = source({
      actions: [{ name: "setsign", label: "Set sign", args: [] }, { label: "dropped" }],
    });
    const actions = await listActions(proxy, "5");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.actions", { uid: "5" });
    expect(actions.map((action) => action.name)).toEqual(["setsign"]);
  });

  it("listActions rejects a reply without a list", async () => {
    await expect(listActions(source({ actions: "no" }), "5")).rejects.toMatchObject({
      code: "bad_response",
    });
  });

  it("runAction sends the action name and its arguments", async () => {
    const proxy = source({ message: "done it" });
    expect(await runAction(proxy, "5", "setsign", { level: 3 })).toBe("done it");
    expect(proxy.request).toHaveBeenCalledWith("client.mapper.action", {
      uid: "5",
      action: "setsign",
      args: { level: 3 },
    });
    expect(await runAction(source({}), "5", "setsign", {})).toBe("Done.");
  });
});
