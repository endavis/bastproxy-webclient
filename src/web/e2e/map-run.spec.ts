import { expect, test, type Locator, type Page, type WebSocketRoute } from "@playwright/test";

import { hello, snapshot, topicRemoved, update } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const TOPIC = "client.mapper.local";
const RUN = "client.mapper.run";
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
  ws: WebSocketRoute;
  subscribed: string[];
}

interface Harness {
  sockets: Socket[];
  problems: string[];
  /** Tell every socket that follows the run topic that a run started. */
  run: (id: string) => void;
  /** What the next subscribe to the run topic answers with. */
  setSnapshot: (data: { id: string } | null) => void;
}

/** Route every page of the context to a mocked proxy; `older` leaves the run topic out. */
async function start(
  page: Page,
  options: { viewOnly?: boolean; older?: boolean } = {},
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
  let latest: { id: string } | null = null;
  const topics = options.older === true ? [TOPIC] : [TOPIC, RUN];
  await page.context().routeWebSocket(/\/ws$/, (ws) => {
    const socket: Socket = { ws, subscribed: [] };
    sockets.push(socket);
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        const topic = String(message["topic"]);
        socket.subscribed.push(topic);
        if (topic === TOPIC) ws.send(snapshot(topic, local));
        else if (topic === RUN) ws.send(snapshot(topic, latest));
      } else if (message["type"] === "request") {
        const name = String(message["name"]);
        const data = (message["data"] ?? {}) as Record<string, unknown>;
        ws.send(
          JSON.stringify({
            v: 1,
            type: "response",
            id: message["id"],
            name,
            ok: true,
            data:
              name === "client.mapper.actions"
                ? { actions: [] }
                : { uid: data["uid"], message: `going to ${String(data["uid"])}` },
          }),
        );
      }
    });
    ws.send(hello("9.9", topics, undefined, options.viewOnly === true));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  return {
    sockets,
    problems,
    run: (id) => {
      latest = { id };
      for (const socket of sockets) {
        if (socket.subscribed.includes(RUN)) socket.ws.send(update(RUN, latest));
      }
    },
    setSnapshot: (data) => {
      latest = data;
    },
  };
}

const CORNER = { x: 3, y: 3 };

const region = (page: Page): Locator => page.getByRole("region", { name: TITLE });
const shape = (page: Page, uid: string): Locator =>
  region(page).locator(`g.room[data-uid="${uid}"] rect`);
const centreButton = (page: Page): Locator =>
  region(page).getByRole("button", { name: "Center Map" });
const runSubscribes = (harness: Harness): number =>
  harness.sockets.flatMap((socket) => socket.subscribed).filter((topic) => topic === RUN).length;

async function open(page: Page, options?: Parameters<typeof start>[1]): Promise<Harness> {
  const harness = await start(page, options);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  return harness;
}

/** Press on an empty spot of the map and drag by `dx` pixels. */
async function dragMap(page: Page, dx: number): Promise<void> {
  const box = await region(page).locator("svg").boundingBox();
  if (box === null) throw new Error("not visible");
  const x = box.x + box.width / 2;
  const y = box.y + box.height - 20;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

async function popOut(page: Page): Promise<Page> {
  await openWindowMenu(page, TITLE, "Layer");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  await expect(popup.getByText("Connected to proxy 9.9")).toBeVisible();
  await expect(region(popup).locator("g.room")).toHaveCount(2);
  return popup;
}

test("a run that starts elsewhere brings the moved map back", async ({ page }) => {
  const harness = await open(page);
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  harness.run("a");
  await expect(centreButton(page)).toHaveCount(0);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  harness.run("b");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("a view-only session gets the map back too", async ({ page }) => {
  const harness = await open(page, { viewOnly: true });
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  harness.run("a");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("a popped-out map gets the map back too", async ({ page }) => {
  const harness = await open(page);
  const popup = await popOut(page);
  await expect.poll(() => harness.sockets[1]?.subscribed.includes(RUN)).toBe(true);
  await dragMap(popup, -60);
  await expect(centreButton(popup)).toBeVisible();
  harness.run("a");
  await expect(centreButton(popup)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("an accepted click and the run it reports end with the map centred", async ({ page }) => {
  const harness = await open(page);
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  await dragMap(page, -60);
  await shape(page, "2").click({ position: CORNER });
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  harness.run("a");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("a run already reported when the page subscribed leaves the moved map alone", async ({
  page,
}) => {
  const harness = await start(page);
  harness.setSnapshot({ id: "old" });
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  // An update that repeats the id the snapshot carried is not news; a new id is.
  harness.sockets[0]?.ws.send(update(RUN, { id: "old" }));
  await page.waitForTimeout(300);
  await expect(centreButton(page)).toBeVisible();
  harness.run("new");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("a reconnect whose snapshot carries a new id leaves the moved map alone", async ({ page }) => {
  const harness = await open(page);
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  harness.setSnapshot({ id: "while-away" });
  await harness.sockets[0]?.ws.close();
  await expect.poll(() => runSubscribes(harness), { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(centreButton(page)).toBeVisible();
  harness.run("after");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("a mapper that reloads is followed again, and its next run brings the map back", async ({
  page,
}) => {
  const harness = await open(page);
  await expect.poll(() => runSubscribes(harness)).toBe(1);
  harness.run("a");
  const socket = harness.sockets[0];
  if (socket === undefined) throw new Error("no socket");
  socket.ws.send(topicRemoved(RUN));
  harness.setSnapshot(null);
  socket.ws.send(JSON.stringify({ v: 1, type: "topics", topics: [TOPIC, RUN] }));
  await expect.poll(() => runSubscribes(harness)).toBeGreaterThan(1);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  harness.run("b");
  await expect(centreButton(page)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});

test("the run topic is not a window of the Window menu", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: `${TITLE} ▸`, exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: new RegExp(RUN) })).toHaveCount(0);
});

test("an older proxy is never asked for the run topic and shows no problem", async ({ page }) => {
  const harness = await open(page, { older: true });
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  // A run this window starts still brings the map back.
  await shape(page, "2").click({ position: CORNER });
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  await expect(centreButton(page)).toHaveCount(0);
  expect(runSubscribes(harness)).toBe(0);
  expect(harness.problems).toEqual([]);
});
