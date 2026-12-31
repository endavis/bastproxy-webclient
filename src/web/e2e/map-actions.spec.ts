import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, snapshot } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const TOPIC = "client.mapper.local";
const TITLE = "Local Map";

const room = (uid: string, x: number): Record<string, unknown> => ({
  uid,
  name: `Room ${uid}`,
  terrain: "road",
  pos: { x, y: 0, z: 0 },
  flags: [],
  markers: [],
  exits: [],
});

const local = {
  uid: "1",
  depth: 10,
  layout: "stored",
  colors: { road: "#336699", "": "#222222" },
  rooms: [room("1", 0), room("2", 1)],
};

interface Socket {
  /** The request frames this socket received, in order. */
  requests: Record<string, unknown>[];
}

interface Harness {
  sockets: Socket[];
  problems: string[];
}

type Answer = (name: string, data: Record<string, unknown>) => Record<string, unknown>;

const ok = (data: Record<string, unknown>): Record<string, unknown> => ({ ok: true, data });
const failed = (code: string, message: string): Record<string, unknown> => ({
  ok: false,
  code,
  message,
});

/** What an up-to-date proxy answers. */
const answer: Answer = (name, data) => {
  switch (name) {
    case "client.mapper.goto":
      return ok({ uid: data["uid"], message: `going to ${String(data["uid"])}` });
    case "client.mapper.walkto":
      return ok({ uid: data["uid"], message: `walking to ${String(data["uid"])}` });
    case "client.mapper.stop":
      return ok({ stopped: ["run stopped"] });
    case "client.mapper.room":
      return ok({
        uid: data["uid"],
        name: `Room ${String(data["uid"])}`,
        area: "market",
        exits: [],
      });
    case "client.mapper.note":
      return "text" in data
        ? ok({ uid: data["uid"], note: data["text"] })
        : ok({ uid: data["uid"], note: "old" });
    default:
      return failed("unknown_request", "unknown request");
  }
};

/** Route every page of the context to a mocked proxy that offers the core local map topic. */
async function start(
  page: Page,
  options: { viewOnly?: boolean; reply?: Answer; local?: Record<string, unknown> } = {},
): Promise<Harness> {
  const problems: string[] = [];
  const watch = (target: Page): void => {
    target.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
    target.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
  };
  watch(page);
  page.context().on("page", watch);
  const sockets: Socket[] = [];
  await page.context().routeWebSocket(/\/ws$/, (ws) => {
    const socket: Socket = { requests: [] };
    sockets.push(socket);
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), options.local ?? local));
      } else if (message["type"] === "request") {
        // The page also probes the layouts plugin; only the mapper's requests are of interest.
        if (String(message["name"]).startsWith("client.mapper.")) socket.requests.push(message);
        const base = { v: 1, type: "response", id: message["id"], name: message["name"] };
        if (options.viewOnly === true) {
          ws.send(
            JSON.stringify({
              v: 1,
              type: "error",
              code: "view_only",
              message: "view only",
              for: "request",
              id: message["id"],
            }),
          );
          return;
        }
        const data = (message["data"] ?? {}) as Record<string, unknown>;
        ws.send(
          JSON.stringify({ ...base, ...(options.reply ?? answer)(String(message["name"]), data) }),
        );
      }
    });
    ws.send(hello("9.9", [TOPIC], undefined, options.viewOnly === true));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  return { sockets, problems };
}

const region = (page: Page): Locator => page.getByRole("region", { name: TITLE });
const shape = (page: Page, uid: string): Locator =>
  region(page).locator(`g.room[data-uid="${uid}"] rect`);
const names = (socket: Socket | undefined): unknown[] =>
  (socket?.requests ?? []).map((request) => request["name"]);

async function open(page: Page, options?: Parameters<typeof start>[1]): Promise<Harness> {
  const harness = await start(page, options);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  return harness;
}

test("a click on a room sends goto and shows the proxy's message", async ({ page }) => {
  const harness = await open(page);
  await shape(page, "2").click();
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  expect(harness.sockets[0]?.requests[0]).toMatchObject({
    name: "client.mapper.goto",
    data: { uid: "2" },
  });
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(harness.problems).toEqual([]);
});

test("a click on empty space sends nothing, and Ctrl+click sends stop", async ({ page }) => {
  const harness = await open(page);
  await region(page)
    .locator("svg")
    .click({ position: { x: 5, y: 5 } });
  expect(names(harness.sockets[0])).toEqual([]);
  await shape(page, "2").click({ modifiers: ["Control"] });
  await expect(region(page).getByRole("status")).toHaveText("run stopped");
  expect(names(harness.sockets[0])).toEqual(["client.mapper.stop"]);
  expect(harness.problems).toEqual([]);
});

test("a drag does not send goto", async ({ page }) => {
  const harness = await open(page);
  const box = await shape(page, "2").boundingBox();
  if (box === null) throw new Error("not visible");
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 5, { steps: 4 });
  await page.mouse.up();
  expect(names(harness.sockets[0])).toEqual([]);
});

test("the right-click menu walks, shows the details and edits the note", async ({ page }) => {
  const harness = await open(page);
  await shape(page, "2").click({ button: "right" });
  await expect(page.getByRole("menu", { name: "Room actions" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Walk here" }).click();
  await expect(region(page).getByRole("status")).toHaveText("walking to 2");

  await shape(page, "2").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Room details..." }).click();
  const details = page.getByRole("dialog", { name: "Room 2 Room 2" });
  await expect(details).toContainText("market");
  await details.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(details).toBeHidden();

  await shape(page, "2").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Edit note..." }).click();
  const note = page.getByRole("dialog", { name: /Note for room 2/ });
  await expect(note.getByLabel("Note")).toHaveValue("old");
  await note.getByLabel("Note").fill("new note");
  await note.getByRole("button", { name: "Save" }).click();
  await expect(note).toBeHidden();
  await expect(region(page).getByRole("status")).toHaveText("Note saved.");
  expect(harness.sockets[0]?.requests.at(-1)).toMatchObject({
    name: "client.mapper.note",
    data: { uid: "2", text: "new note" },
  });
  expect(harness.problems).toEqual([]);
});

test("the keyboard moves a cursor, goes to a room and opens its menu", async ({ page }) => {
  const harness = await open(page);
  await region(page).getByRole("application").focus();
  await page.keyboard.press("ArrowRight");
  await expect(region(page).locator("g.room.selected")).toHaveAttribute("data-uid", "2");
  await page.keyboard.press("Enter");
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  await region(page).getByRole("application").focus();
  await page.keyboard.press("Shift+F10");
  await expect(page.getByRole("menu", { name: "Room actions" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(region(page).getByRole("application")).toBeFocused();
  expect(names(harness.sockets[0])).toEqual(["client.mapper.goto", "client.mapper.actions"]);
  expect(harness.problems).toEqual([]);
});

test("a view-only session gets the bare map: no tab stop and no menu", async ({ page }) => {
  const harness = await open(page, { viewOnly: true });
  await expect(region(page).getByRole("application")).toHaveCount(0);
  await shape(page, "2").click();
  await shape(page, "2").click({ button: "right" });
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(names(harness.sockets[0])).toEqual([]);
});

test("a proxy without the request shows that it is not supported", async ({ page }) => {
  const harness = await open(page, { reply: () => failed("unknown_request", "no such request") });
  await shape(page, "2").click();
  await expect(region(page).getByRole("alert")).toHaveText(
    "The proxy does not support this request.",
  );
  expect(harness.problems).toEqual([]);
});

test("a failure shows the proxy's message as text", async ({ page }) => {
  const harness = await open(page, {
    reply: () => failed("unknown_room", "no room <b>2</b>"),
  });
  await shape(page, "2").click();
  await expect(region(page).getByRole("alert")).toHaveText("no room <b>2</b>");
  expect(harness.problems).toEqual([]);
});

test("a popped-out Map window acts through its own socket", async ({ page }) => {
  const harness = await start(page);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  await openWindowMenu(page, TITLE, "Layer");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  await expect(popup.getByText("Connected to proxy 9.9")).toBeVisible();
  await expect(region(popup).locator("g.room")).toHaveCount(2);
  await region(popup).locator('g.room[data-uid="2"] rect').click();
  await expect(region(popup).getByRole("status")).toHaveText("going to 2");
  expect(names(harness.sockets[1])).toEqual(["client.mapper.goto"]);
  expect(names(harness.sockets[0])).toEqual([]);
  expect(harness.problems).toEqual([]);
});

const withExits = (uid: string, exits: Record<string, unknown>[]): Record<string, unknown> => ({
  ...room(uid, uid === "1" ? 0 : 1),
  exits,
});

/** Two rooms, the first with a plain exit and a custom one. */
const editable = {
  ...local,
  rooms: [
    withExits("1", [
      { dir: "e", touid: "2", unexplored: false },
      { dir: "cave", touid: "2", unexplored: false },
    ]),
    withExits("2", []),
  ],
};

/** An up-to-date proxy that also offers one made-up plugin action. */
const withActions: Answer = (name, data) => {
  if (name === "client.mapper.actions") {
    return ok({
      actions: [
        {
          name: "setsign",
          label: "Set sign",
          args: [
            { name: "exit", label: "Exit", type: "exit", required: true },
            { name: "level", label: "Level", type: "int", required: true, min: 1, max: 9 },
          ],
          current: { e: { level: 3 } },
        },
      ],
    });
  }
  if (name === "client.mapper.purge") return ok({ uid: data["uid"], backup: "backup-1.db" });
  if (name === "client.mapper.action") return ok({ message: "Sign set." });
  if (name === "client.mapper.exitdel") return ok({ message: "Exit deleted." });
  return answer(name, data);
};

const menuItem = (page: Page, name: string): Locator =>
  page.getByRole("menuitem", { name, exact: true });

test("deleting a room asks first: Cancel sends nothing, confirming names the backup", async ({
  page,
}) => {
  const harness = await open(page, { reply: withActions, local: editable });
  await shape(page, "2").click({ button: "right" });
  await menuItem(page, "Delete room...").click();
  const ask = page.getByRole("dialog", { name: "Delete room 2 Room 2?" });
  await expect(ask.getByRole("button", { name: "Cancel" })).toBeFocused();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toBeHidden();
  expect(names(harness.sockets[0])).not.toContain("client.mapper.purge");

  await shape(page, "2").click({ button: "right" });
  await menuItem(page, "Delete room...").click();
  await ask.getByRole("button", { name: "Delete room", exact: true }).click();
  await expect(ask).toBeHidden();
  await expect(region(page).getByRole("status")).toHaveText("Room 2 deleted. Backup: backup-1.db");
  expect(harness.sockets[0]?.requests.filter((r) => r["name"] === "client.mapper.purge")).toEqual([
    expect.objectContaining({ data: { uid: "2" } }),
  ]);
  expect(harness.problems).toEqual([]);
});

test("a plugin action opens a form from the proxy's list and sends typed arguments", async ({
  page,
}) => {
  const harness = await open(page, { reply: withActions, local: editable });
  await shape(page, "1").click({ button: "right" });
  await menuItem(page, "Set sign").click();
  const form = page.getByRole("dialog", { name: /Set sign/ });
  await expect(form.getByLabel("Level")).toHaveValue("3");
  await form.getByLabel("Level").fill("12");
  await form.getByRole("button", { name: "Run" }).click();
  await expect(form.getByRole("alert")).toHaveText("Level must be a whole number from 1 to 9.");
  await form.getByLabel("Level").fill("5");
  await form.getByRole("button", { name: "Run" }).click();
  await expect(form).toBeHidden();
  await expect(region(page).getByRole("status")).toHaveText("Sign set.");
  expect(harness.sockets[0]?.requests.at(-1)).toMatchObject({
    name: "client.mapper.action",
    data: { uid: "1", action: "setsign", args: { exit: "e", level: 5 } },
  });
  expect(harness.problems).toEqual([]);
});

test("an exit is deleted from its submenu without a confirmation", async ({ page }) => {
  const harness = await open(page, { reply: withActions, local: editable });
  await shape(page, "1").click({ button: "right" });
  await menuItem(page, "Delete exit ▸").click();
  await menuItem(page, "cave -> 2").click();
  await expect(region(page).getByRole("status")).toHaveText("Exit deleted.");
  expect(harness.sockets[0]?.requests.at(-1)).toMatchObject({
    name: "client.mapper.exitdel",
    data: { uid: "1", dir: "cave" },
  });
  expect(harness.problems).toEqual([]);
});

test("an older proxy gets the move and look entries only, with no error shown", async ({
  page,
}) => {
  const harness = await open(page, { local: editable });
  await shape(page, "1").click({ button: "right" });
  await expect(menuItem(page, "Edit note...")).toBeVisible();
  await expect(menuItem(page, "Delete room...")).toHaveCount(0);
  await expect(page.getByRole("menuitem")).toHaveCount(5);
  await expect(region(page).getByRole("alert")).toHaveCount(0);
  expect(names(harness.sockets[0])).toEqual(["client.mapper.actions"]);
  expect(harness.problems).toEqual([]);
});

test("a view-only session offers no menu and asks for no actions", async ({ page }) => {
  const harness = await open(page, { viewOnly: true, local: editable });
  await shape(page, "1").click({ button: "right" });
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(names(harness.sockets[0])).toEqual([]);
});

test("a popped-out Map window edits through its own socket", async ({ page }) => {
  const harness = await start(page, { reply: withActions, local: editable });
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  await openWindowMenu(page, TITLE, "Layer");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  await expect(popup.getByText("Connected to proxy 9.9")).toBeVisible();
  await expect(region(popup).locator("g.room")).toHaveCount(2);
  await region(popup).locator('g.room[data-uid="2"] rect').click({ button: "right" });
  await popup.getByRole("menuitem", { name: "Delete room...", exact: true }).click();
  await popup.getByRole("button", { name: "Delete room", exact: true }).click();
  await expect(region(popup).getByRole("status")).toHaveText("Room 2 deleted. Backup: backup-1.db");
  expect(names(harness.sockets[1])).toContain("client.mapper.purge");
  expect(names(harness.sockets[0])).toEqual([]);
  expect(harness.problems).toEqual([]);
});
