import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, VIEW_PASSWORD, login, openWindow, runCommand, trackProblems } from "./proxy";

const TITLE = "Local Map";
const RUN = "client.mapper.run";
const MAPPER = "plugins.client.mapper";
const MAPVIEW = "plugins.bpwce2e.mapview";

/** What a page's sockets carried: the newest topic list and every topic it subscribed to. */
interface Wire {
  topics: string[];
  subscribed: string[];
}

/** Record the topic list and the subscribes of every socket of a page; attach before login. */
function trackWire(page: Page): Wire {
  const wire: Wire = { topics: [], subscribed: [] };
  page.on("websocket", (socket) => {
    socket.on("framesent", (frame) => {
      const message = JSON.parse(String(frame.payload)) as Record<string, unknown>;
      if (message["type"] === "subscribe") wire.subscribed.push(String(message["topic"]));
    });
    socket.on("framereceived", (frame) => {
      const message = JSON.parse(String(frame.payload)) as Record<string, unknown>;
      if ((message["type"] === "hello" || message["type"] === "topics") && message["topics"]) {
        wire.topics = message["topics"] as string[];
      }
    });
  });
  return wire;
}

const region = (page: Page): Locator => page.getByRole("region", { name: TITLE });
const centreButton = (page: Page): Locator =>
  region(page).getByRole("button", { name: "Center Map" });
const runSubscribes = (wire: Wire): number => wire.subscribed.filter((t) => t === RUN).length;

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

/** Load the mapper and the fixture, and fill the map. */
async function setup(page: Page): Promise<void> {
  await runCommand(page, `#bp.core.pluginm.load ${MAPPER}`);
  await runCommand(page, `#bp.core.pluginm.load ${MAPVIEW}`);
  await runCommand(page, "#bp.bpwce2e.mapview.seed");
  await expect(page.getByRole("log")).toContainText("Seeded 3 rooms");
  // The mapper may be loaded already, still holding a goto an earlier test sent (no MUD walks it);
  // a game report made while it is moving would count as part of that goto.
  await runCommand(page, "#bp.client.mapper.stop");
}

/** Unload the fixture, then the mapper, whatever the test did. */
async function teardown(page: Page): Promise<void> {
  await runCommand(page, `#bp.core.pluginm.unload ${MAPVIEW}`);
  await runCommand(page, `#bp.core.pluginm.unload ${MAPPER}`);
}

async function openMap(page: Page): Promise<void> {
  await openWindow(page, TITLE);
  await expect(region(page).locator("g.room")).toHaveCount(3);
}

/** The window's own menu > Layer > Pop out; returns the new tab. */
async function popOut(page: Page): Promise<Page> {
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Layer ▸", exact: true }).click();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  await expect(region(popup).locator("g.room")).toHaveCount(3);
  return popup;
}

/** Run a test with the mapper and fixture loaded; skip it on a core that lacks the run topic. */
async function withMap(
  page: Page,
  body: (wire: Wire, problems: string[]) => Promise<void>,
  options: { older?: boolean } = {},
): Promise<void> {
  const wire = trackWire(page);
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  try {
    await setup(page);
    await expect.poll(() => wire.topics.includes("client.mapper.local")).toBe(true);
    const listed = wire.topics.includes(RUN);
    test.skip(options.older === true ? listed : !listed, "needs a core that lists " + RUN);
    await body(wire, problems);
  } finally {
    await teardown(page);
  }
}

test("a typed goto brings a moved map back", async ({ page }) => {
  await withMap(page, async (wire, problems) => {
    await openMap(page);
    await expect.poll(() => runSubscribes(wire)).toBe(1);
    await dragMap(page, -60);
    await expect(centreButton(page)).toBeVisible();
    await runCommand(page, "#bp.client.mapper.goto 3");
    await expect(centreButton(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
});

test("a typed walkto brings a moved map back", async ({ page }) => {
  await withMap(page, async (wire, problems) => {
    await openMap(page);
    await expect.poll(() => runSubscribes(wire)).toBe(1);
    await dragMap(page, -60);
    await expect(centreButton(page)).toBeVisible();
    await runCommand(page, "#bp.client.mapper.walkto 3");
    await expect(centreButton(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
});

test("a run a plugin reports brings a moved map back", async ({ page }) => {
  await withMap(page, async (wire, problems) => {
    await openMap(page);
    await expect.poll(() => runSubscribes(wire)).toBe(1);
    await dragMap(page, -60);
    await expect(centreButton(page)).toBeVisible();
    await runCommand(page, "#bp.bpwce2e.mapview.run");
    await expect(centreButton(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
});

test("a goto typed in one session brings back a view-only session's map", async ({
  page,
  browser,
}) => {
  await withMap(page, async () => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    try {
      const viewer = await context.newPage();
      const wire = trackWire(viewer);
      const problems = trackProblems(viewer);
      await login(viewer, VIEW_PASSWORD);
      await openMap(viewer);
      await expect.poll(() => runSubscribes(wire)).toBe(1);
      await dragMap(viewer, -60);
      await expect(centreButton(viewer)).toBeVisible();
      await runCommand(page, "#bp.client.mapper.goto 3");
      await expect(centreButton(viewer)).toHaveCount(0);
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

test("a popped-out map gets the map back too", async ({ page }) => {
  await withMap(page, async (wire, problems) => {
    await openMap(page);
    const popup = await popOut(page);
    const popupProblems = trackProblems(popup);
    await expect(popup.getByText(/Connected/)).toBeVisible();
    await dragMap(popup, -60);
    await expect(centreButton(popup)).toBeVisible();
    await runCommand(page, "#bp.client.mapper.goto 3");
    await expect(centreButton(popup)).toHaveCount(0);
    // The main page hides the window while its tab answers, so it does not follow the run.
    expect(runSubscribes(wire)).toBeLessThanOrEqual(1);
    expect(problems).toEqual([]);
    expect(popupProblems).toEqual([]);
  });
});

test("a mapper that reloads is followed again", async ({ page }) => {
  await withMap(page, async (wire, problems) => {
    await openMap(page);
    await expect.poll(() => runSubscribes(wire)).toBe(1);
    await runCommand(page, `#bp.core.pluginm.reload ${MAPPER}`);
    await expect.poll(() => runSubscribes(wire)).toBeGreaterThan(1);
    await runCommand(page, "#bp.bpwce2e.mapview.seed");
    await expect(region(page).locator("g.room")).toHaveCount(3);
    await dragMap(page, -60);
    await expect(centreButton(page)).toBeVisible();
    await runCommand(page, "#bp.client.mapper.goto 3");
    await expect(centreButton(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
});

test("the run topic is not a window of the Window menu", async ({ page }) => {
  await withMap(page, async () => {
    await page.getByRole("button", { name: "Window" }).click();
    await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: `${TITLE} ▸`, exact: true })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: new RegExp(RUN) })).toHaveCount(0);
  });
});

test("a core without the run topic is never asked for it and shows no problem", async ({
  page,
}) => {
  await withMap(
    page,
    async (wire, problems) => {
      await openMap(page);
      await dragMap(page, -60);
      await expect(centreButton(page)).toBeVisible();
      await runCommand(page, "#bp.client.mapper.goto 3");
      // Nothing tells this window about a typed command, so the map stays where it was dragged.
      await page.waitForTimeout(1500);
      await expect(centreButton(page)).toBeVisible();
      expect(runSubscribes(wire)).toBe(0);
      expect(problems).toEqual([]);
    },
    { older: true },
  );
});
