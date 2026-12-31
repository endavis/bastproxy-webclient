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

interface Harness {
  /** The mapper request names each socket received, in order. */
  requests: string[][];
  problems: string[];
}

/** Route every page of the context to a mocked proxy that offers the core local map topic. */
async function start(page: Page, options: { viewOnly?: boolean } = {}): Promise<Harness> {
  const problems: string[] = [];
  const watch = (target: Page): void => {
    target.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
    target.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
  };
  watch(page);
  page.context().on("page", watch);
  const requests: string[][] = [];
  await page.context().routeWebSocket(/\/ws$/, (ws) => {
    const seen: string[] = [];
    requests.push(seen);
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), local));
      } else if (message["type"] === "request") {
        const name = String(message["name"]);
        if (name.startsWith("client.mapper.")) seen.push(name);
        const data = (message["data"] ?? {}) as Record<string, unknown>;
        const answer =
          options.viewOnly === true
            ? {
                v: 1,
                type: "error",
                code: "view_only",
                message: "view only",
                for: "request",
                id: message["id"],
              }
            : {
                v: 1,
                type: "response",
                id: message["id"],
                name,
                ok: true,
                data:
                  name === "client.mapper.actions"
                    ? { actions: [] }
                    : { uid: data["uid"], message: `going to ${String(data["uid"])}` },
              };
        ws.send(JSON.stringify(answer));
      }
    });
    ws.send(hello("9.9", [TOPIC], undefined, options.viewOnly === true));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  return { requests, problems };
}

/** Where on a room's box to press: its middle holds the room number, which takes the press. */
const CORNER = { x: 3, y: 3 };

const region = (page: Page): Locator => page.getByRole("region", { name: TITLE });
const shape = (page: Page, uid: string): Locator =>
  region(page).locator(`g.room[data-uid="${uid}"] rect`);
const centreButton = (page: Page): Locator =>
  region(page).getByRole("button", { name: "Center Map" });

/** The width of the part of the drawing the svg shows: smaller when zoomed in. */
async function shownWidth(page: Page): Promise<number> {
  const box = await region(page).locator("svg").getAttribute("viewBox");
  return Number((box ?? "").split(" ")[2]);
}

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

test("the wheel zooms the map without scrolling the page, and the buttons zoom too", async ({
  page,
}) => {
  const harness = await open(page);
  const plain = await shownWidth(page);
  const box = await region(page).locator("svg").boundingBox();
  if (box === null) throw new Error("not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -100);
  await expect.poll(() => shownWidth(page)).toBeLessThan(plain);
  expect(await page.evaluate<number>("window.scrollY")).toBe(0);
  const zoomed = await shownWidth(page);
  await region(page).getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(() => shownWidth(page)).toBeGreaterThan(zoomed);
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => shownWidth(page)).toBe(zoomed);
  expect(harness.requests[0]).toEqual([]);
  expect(harness.problems).toEqual([]);
});

test("a drag moves the map, sends nothing, and Center Map brings it back", async ({ page }) => {
  const harness = await open(page);
  await expect(centreButton(page)).toHaveCount(0);
  const before = await region(page).locator("svg").getAttribute("viewBox");
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  expect(await region(page).locator("svg").getAttribute("viewBox")).not.toBe(before);
  expect(harness.requests[0]).toEqual([]);
  await centreButton(page).click();
  await expect(centreButton(page)).toHaveCount(0);
  expect(await region(page).locator("svg").getAttribute("viewBox")).toBe(before);
  expect(harness.problems).toEqual([]);
});

test("Center Map is in the right-click menu of the empty map once the map was moved", async ({
  page,
}) => {
  await open(page);
  const box = await region(page).locator("svg").boundingBox();
  if (box === null) throw new Error("not visible");
  const spot = { x: box.width / 2, y: box.height - 20 };
  await region(page).locator("svg").click({ button: "right", position: spot });
  await expect(page.getByRole("menu")).toHaveCount(0);
  await dragMap(page, -60);
  await region(page).locator("svg").click({ button: "right", position: spot });
  await page.getByRole("menuitem", { name: "Center Map" }).click();
  await expect(centreButton(page)).toHaveCount(0);
});

test("a click after zooming and moving still goes to the room under the pointer", async ({
  page,
}) => {
  const harness = await open(page);
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  await dragMap(page, -40);
  await shape(page, "2").click({ position: CORNER });
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  expect(harness.requests[0]).toEqual(["client.mapper.goto"]);
  // The accepted request brings the map back; the menu is opened once it has stopped moving.
  await expect(centreButton(page)).toHaveCount(0);
  await shape(page, "1").click({ button: "right", position: CORNER });
  const menu = page.getByRole("menu", { name: "Room actions" });
  await expect(menu).toBeVisible();
  const at = await shape(page, "1").boundingBox();
  const placed = await menu.boundingBox();
  if (at === null || placed === null) throw new Error("not visible");
  // The menu opens at the pointer, shifted left only as far as it takes to fit the viewport.
  const pointer = at.x + CORNER.x;
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("no viewport");
  expect(Math.abs(placed.x - Math.min(pointer, viewport.width - placed.width))).toBeLessThan(2);
});

test("the zoom is kept over a reload and the pan is not", async ({ page }) => {
  await open(page);
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  const zoomed = await shownWidth(page);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await expect(region(page).locator("g.room")).toHaveCount(2);
  expect(await shownWidth(page)).toBe(zoomed);
  await expect(centreButton(page)).toHaveCount(0);
});

test("with reduced motion the map jumps back when a run starts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  await shape(page, "2").click({ position: CORNER });
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  await expect(centreButton(page)).toHaveCount(0, { timeout: 500 });
});

test("without reduced motion the map glides back when a run starts", async ({ page }) => {
  await open(page);
  await dragMap(page, -60);
  await shape(page, "2").click({ position: CORNER });
  await expect(region(page).getByRole("status")).toHaveText("going to 2");
  await expect(centreButton(page)).toHaveCount(0);
});

test("a view-only session zooms and drags the map with no request", async ({ page }) => {
  const harness = await open(page, { viewOnly: true });
  const plain = await shownWidth(page);
  await region(page).getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => shownWidth(page)).toBeLessThan(plain);
  await dragMap(page, -60);
  await expect(centreButton(page)).toBeVisible();
  await shape(page, "2").click({ button: "right", position: CORNER });
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(harness.requests[0]).toEqual([]);
});

test("a popped-out Map window zooms and drags too", async ({ page }) => {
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
  const plain = await shownWidth(popup);
  await region(popup).getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => shownWidth(popup)).toBeLessThan(plain);
  await dragMap(popup, -60);
  await expect(centreButton(popup)).toBeVisible();
  await centreButton(popup).click();
  await expect(centreButton(popup)).toHaveCount(0);
  expect(harness.problems).toEqual([]);
});
