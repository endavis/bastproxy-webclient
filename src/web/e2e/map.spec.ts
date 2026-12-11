import { expect, test, type Locator, type Page } from "@playwright/test";

import { hello, snapshot, update } from "./socket";
import { toggleWindow } from "./windowMenu";

const TOPIC = "client.mapper.local";
const TITLE = "Local Map";

const room = (uid: string, x: number, y: number, terrain: string): Record<string, unknown> => ({
  uid,
  name: `Room ${uid}`,
  terrain,
  pos: { x, y, z: 0 },
  flags: [],
  markers: [],
  exits: [],
});

const local = (uid: string, rooms: Record<string, unknown>[]): Record<string, unknown> => ({
  uid,
  depth: 10,
  layout: "stored",
  colors: { road: "#336699", "": "#222222" },
  rooms,
});

/** Route the page to a mocked proxy that offers the core local map topic; returns its pusher. */
async function start(page: Page): Promise<(data: Record<string, unknown>) => void> {
  const sockets: { send: (frame: string) => void }[] = [];
  await page.context().routeWebSocket(/\/ws$/, (ws) => {
    sockets.push({ send: (frame) => ws.send(frame) });
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(
          snapshot(
            String(message["topic"]),
            local("1", [room("1", 0, 0, "road"), room("2", 1, 0, "road")]),
          ),
        );
      }
    });
    ws.send(hello("9.9", [TOPIC]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  return (data) => {
    for (const socket of sockets) socket.send(update(TOPIC, data));
  };
}

const region = (page: Page): Locator => page.getByRole("region", { name: TITLE });

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("the local map window draws the rooms and keeps the current room centred", async ({
  page,
}) => {
  await start(page);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  await expect(region(page).locator("g.room.current")).toHaveCount(1);

  const current = await centre(region(page).locator("g.room.current rect"));
  const svg = await centre(region(page).locator("svg"));
  expect(Math.abs(current.x - svg.x)).toBeLessThan(2);
  expect(Math.abs(current.y - svg.y)).toBeLessThan(2);

  await region(page).evaluate((element) => {
    const shell = element.closest("section");
    if (shell) shell.style.width = "700px";
  });
  await expect
    .poll(async () =>
      Math.abs(
        (await centre(region(page).locator("g.room.current rect"))).x -
          (await centre(region(page).locator("svg"))).x,
      ),
    )
    .toBeLessThan(2);
});

test("an update redraws the map and a room's title names it", async ({ page }) => {
  const push = await start(page);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  push(local("2", [room("1", -1, 0, "road"), room("2", 0, 0, "road"), room("3", 1, 0, "road")]));
  await expect(region(page).locator("g.room")).toHaveCount(3);
  await expect(region(page).locator("g.room.current title")).toHaveText("2 Room 2");
});
