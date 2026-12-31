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

/** A map from a proxy that sends the area, note, kind and exit keys, around the made-up market. */
function market(uid: string): Record<string, unknown> {
  const detailed = (
    id: string,
    x: number,
    extra: Record<string, unknown>,
  ): Record<string, unknown> => ({
    ...room(id, x, 0, "road"),
    area: id === "3" ? "docks" : "market",
    ...extra,
  });
  return {
    ...local(uid, [
      detailed("1", 0, {
        name: "Fountain",
        exits: [
          { dir: "e", touid: "2", unexplored: false, locked: true, one_way: true },
          { dir: "n", touid: "-1", unexplored: true },
        ],
      }),
      detailed("2", 1, {
        name: "Armoury",
        kind: "shop",
        note: "Buy a spare sword here.",
        details: "details: pk\nowner: Brenna",
        flags: ["norecall"],
        exits: [{ dir: "e", touid: "3", unexplored: false }],
      }),
      detailed("3", 2, { name: "Dock gate" }),
    ]),
    area: { uid: "market", name: "Market Square" },
    areas: { market: "Market Square", docks: "The Docks" },
  };
}

test("a proxy with the area keys gets the heading, frames, locks and a long tooltip", async ({
  page,
}) => {
  const push = await start(page);
  await toggleWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(2);
  // The older data above has no heading and no list.
  await expect(region(page).locator(".heading")).toHaveCount(0);

  push(market("1"));
  await expect(region(page).locator(".heading")).toHaveText("Fountain · Market Square · 1");
  const armoury = region(page).locator('g.room[data-uid="2"]');
  await expect(armoury.locator("rect")).toHaveCount(1);
  await expect(armoury.locator("rect")).toHaveAttribute("fill", "#ffad2f");
  await expect(armoury.locator("rect")).toHaveClass(/frame-pk/);
  // The PK room shows its note outline and no-recall as rings, outside the box.
  await expect(region(page).locator("rect.ring")).toHaveCount(2);
  await expect(region(page).locator("rect.ring.note")).toHaveCount(1);
  await expect(region(page).locator("rect.ring.norecall")).toHaveCount(1);
  // The exit that is locked and one way: a red line with an arrowhead.
  await expect(region(page).locator("line.link.locked")).toHaveCount(1);
  await expect(region(page).locator("polygon.arrow.locked")).toHaveCount(1);
  // The Dock gate is in another area: rounded corners.
  await expect(region(page).locator('g.room[data-uid="3"] rect')).toHaveAttribute("rx", "12");
  const tip = armoury.locator("title");
  await expect(tip).toContainText("Area: Market Square");
  await expect(tip).toContainText("Note: Buy a spare sword here.");
  await expect(tip).toContainText("Exits: e to 3 Dock gate");
  await expect(region(page).locator("ul.rooms-list li")).toHaveCount(3);
});

test("the line between rooms just walked is thick, and red shows only on PK and locks", async ({
  page,
}) => {
  const push = await start(page);
  await toggleWindow(page, TITLE);
  push(market("1"));
  await expect(region(page).locator("g.room")).toHaveCount(3);
  await expect(region(page).locator("line.link.recent")).toHaveCount(0);
  push(market("2"));
  await expect(region(page).locator("line.link.recent")).toHaveCount(1);
  // The thick line is 4 wide; the locked one stays 2.
  await expect(region(page).locator("line.link.recent")).toHaveCSS("stroke-width", "4px");
  await expect(region(page).locator("rect.ring.norecall")).toHaveCSS(
    "stroke",
    "rgb(170, 102, 255)",
  );
  // Room 2 is PK and cannot be recalled from: once the character leaves it, its box is red.
  push(market("3"));
  await expect(region(page).locator("g.room.current")).toHaveAttribute("data-uid", "3");
  await expect(region(page).locator('g.room[data-uid="2"] rect')).toHaveCSS(
    "stroke",
    "rgb(255, 51, 51)",
  );
});

test("an exit to a room two cells away is a dashed stub, not a line", async ({ page }) => {
  const push = await start(page);
  await toggleWindow(page, TITLE);
  const data = market("1");
  const rooms = (data["rooms"] as Record<string, unknown>[]).map((item) =>
    item["uid"] === "3" ? { ...item, pos: { x: 3, y: 0, z: 0 } } : item,
  );
  push({ ...data, rooms });
  await expect(region(page).locator("g.room")).toHaveCount(3);
  // Room 1 reaches room 2 (one cell), room 2 reaches room 3 (a gap): one line and one stub.
  await expect(region(page).locator("line.link")).toHaveCount(1);
  await expect(region(page).locator("line.misfit")).toHaveCount(1);
  await expect(region(page).locator('g.room[data-uid="2"] title')).toContainText(
    "Exits: e to 3 Dock gate",
  );
});
