import { expect, test, type Page } from "@playwright/test";

import { callResult, hello, snapshot, update } from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

const TITLE = "Pop view";

const view = (count: number): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  body: [
    {
      type: "text",
      lines: [
        { spans: [{ text: `Count: ${count}`, fg: null, bg: null, bold: false }] },
        {
          spans: [
            {
              text: "go north",
              fg: null,
              bg: null,
              bold: false,
              link: { command: "demo.go", args: ["north"] },
            },
          ],
        },
        {
          spans: [
            {
              text: "ask who",
              fg: null,
              bg: null,
              bold: false,
              link: {
                command: "demo.ask",
                args: ["chat"],
                prompt: [{ name: "who", label: "Who" }],
              },
            },
          ],
        },
      ],
    },
  ],
  menu: [
    {
      label: "Rename",
      command: "demo.rename",
      prompt: [{ name: "name", label: "New name", default: "old" }],
    },
  ],
});

interface Socket {
  send: (frame: string) => void;
  received: Record<string, unknown>[];
  open: boolean;
}

interface Harness {
  sockets: Socket[];
  problems: string[];
  /** Change the data and tell every page that follows the topic. */
  setCount: (count: number) => void;
}

/** Route every page of the context to one mocked proxy; each socket keeps what it received. */
async function start(
  page: Page,
  make: (count: number) => Record<string, unknown> = view,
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
  let count = 1;
  await page.context().routeWebSocket(/\/ws$/, (ws) => {
    const socket: Socket = { send: (frame) => ws.send(frame), received: [], open: true };
    sockets.push(socket);
    ws.onClose(() => {
      socket.open = false;
    });
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      socket.received.push(message);
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), make(count)));
      } else if (message["type"] === "call") {
        ws.send(callResult(message["id"], "went north"));
      }
    });
    ws.send(hello("9.9", ["test.alpha", "test.beta"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  return {
    sockets,
    problems,
    setCount: (next) => {
      count = next;
      for (const socket of sockets) {
        if (socket.open) socket.send(update("test.alpha", make(next)));
      }
    },
  };
}

const region = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("region", { name: TITLE });

/** Window > Windows > test.alpha > the window's own Layer > Pop out; returns the new tab. */
async function popOut(page: Page): Promise<Page> {
  await toggleWindow(page, "test.alpha");
  await expect(region(page)).toContainText("Count: 1");
  await openWindowMenu(page, TITLE, "Layer");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  await expect(popup.getByText("Connected to proxy 9.9")).toBeVisible();
  return popup;
}

test("a popped-out window shows alone in its tab and the main page hides it", async ({ page }) => {
  const harness = await start(page);
  const popup = await popOut(page);
  expect(new URL(popup.url()).search).toBe("?window=test.alpha");
  await expect(region(popup)).toContainText("Count: 1");
  await expect(popup.getByLabel("Command")).toHaveCount(0);
  await expect(popup.getByRole("button", { name: "Window", exact: true })).toHaveCount(0);
  await expect(region(page)).toBeHidden();
  await expect(popup).toHaveTitle("Pop view - bastproxy");

  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "test.alpha (popped out)" })).toBeVisible();
  expect(harness.problems).toEqual([]);
});

test("a live update reaches the popped-out window and a link click uses its own socket", async ({
  page,
}) => {
  const harness = await start(page);
  const popup = await popOut(page);
  harness.setCount(2);
  await expect(region(popup)).toContainText("Count: 2");
  const popupSocket = harness.sockets[1];
  const mainSocket = harness.sockets[0];
  if (popupSocket === undefined || mainSocket === undefined) throw new Error("no sockets");
  await region(popup).getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  await expect(popup.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(popupSocket.received.filter((message) => message["type"] === "call")).toHaveLength(1);
  expect(mainSocket.received.filter((message) => message["type"] === "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});

test("closing the popped-out tab brings the window back to the main page", async ({ page }) => {
  const harness = await start(page);
  const popup = await popOut(page);
  await popup.close();
  await expect(region(page)).toBeVisible({ timeout: 15_000 });
  await expect(region(page)).toContainText("Count: 1");
  expect(harness.problems).toEqual([]);
});

test("a reload of the main page keeps the window hidden while its tab is open", async ({
  page,
}) => {
  const harness = await start(page);
  const popup = await popOut(page);
  await page.reload();
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  // The popped tab answers the first ping; wait past the timeout of a window that does not.
  await page.waitForTimeout(7000);
  await expect(region(page)).toBeHidden();
  await expect(region(popup)).toBeVisible();
  expect(harness.problems).toEqual([]);
});

test("bringing the window back from the menu closes the popped-out tab", async ({ page }) => {
  const harness = await start(page);
  const popup = await popOut(page);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha (popped out)" }).click();
  await expect(region(page)).toBeVisible();
  await expect.poll(() => popup.isClosed(), { timeout: 10_000 }).toBe(true);
  expect(harness.problems).toEqual([]);
});

test("the popped-out window's Return button brings it back and closes the tab", async ({
  page,
}) => {
  const harness = await start(page);
  const popup = await popOut(page);
  await popup.getByRole("button", { name: `Return ${TITLE} to the main page` }).click();
  await expect(region(page)).toBeVisible();
  await expect.poll(() => popup.isClosed(), { timeout: 10_000 }).toBe(true);
  expect(harness.problems).toEqual([]);
});

test("a blocked pop-up shows the notice and leaves the window where it is", async ({ page }) => {
  const harness = await start(page);
  await page.evaluate("window.open = () => null");
  await toggleWindow(page, "test.alpha");
  await expect(region(page)).toContainText("Count: 1");
  await openWindowMenu(page, TITLE, "Layer");
  await page.getByRole("menuitem", { name: "Pop out", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("The browser blocked the new tab");
  await expect(region(page)).toBeVisible();
  expect(harness.problems).toEqual([]);
});

test("a popped-out window asks for a link's prompt in its own tab and sends one call there", async ({
  page,
}) => {
  const harness = await start(page);
  const popup = await popOut(page);
  const popupSocket = harness.sockets[1];
  const mainSocket = harness.sockets[0];
  if (popupSocket === undefined || mainSocket === undefined) throw new Error("no sockets");
  const calls = (): Record<string, unknown>[] =>
    popupSocket.received.filter((message) => message["type"] === "call");

  await region(popup).getByRole("button", { name: "ask who" }).click();
  const dialog = popup.getByRole("dialog", { name: "demo.ask" });
  await expect(dialog.getByLabel("Who")).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(calls()).toHaveLength(0);

  await region(popup).getByRole("button", { name: "ask who" }).click();
  await dialog.getByLabel("Who").fill("Bob");
  await popup.keyboard.press("Enter");
  await expect.poll(() => calls().length).toBe(1);
  expect(calls()[0]).toMatchObject({ command: "demo.ask", args: ["chat", "Bob"] });
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");

  await region(popup)
    .getByRole("button", { name: `M: Menu for ${TITLE}` })
    .click();
  await popup.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const rename = popup.getByRole("dialog", { name: "Rename" });
  await expect(rename.getByLabel("New name")).toHaveValue("old");
  await popup.keyboard.press("Enter");
  await expect.poll(() => calls().length).toBe(2);
  expect(calls()[1]).toMatchObject({ command: "demo.rename", args: ["old"] });
  expect(mainSocket.received.filter((message) => message["type"] === "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});

const choiceView = (count: number): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  body: [
    {
      type: "tabs",
      tabs: [
        {
          type: "tab",
          id: "overview",
          label: "Overview",
          body: [
            {
              type: "text",
              lines: [{ spans: [{ text: `Count: ${count}`, fg: null, bg: null, bold: false }] }],
            },
          ],
        },
        { type: "tab", id: "actions", label: "Actions", body: [] },
      ],
    },
  ],
  menu: [
    {
      label: "Pick",
      command: "demo.pick",
      prompt: [
        {
          name: "tab",
          label: "Tab",
          choices: [
            { value: "overview", label: "Overview page" },
            { value: "actions", label: "Actions page" },
          ],
          default: "overview",
          default_selected_tab: true,
        },
      ],
    },
  ],
});

test("a popped-out window's dropdown starts on the tab shown in its own tab", async ({ page }) => {
  const harness = await start(page, choiceView);
  const popup = await popOut(page);
  const popupSocket = harness.sockets[1];
  if (popupSocket === undefined) throw new Error("no popup socket");
  const calls = (): Record<string, unknown>[] =>
    popupSocket.received.filter((message) => message["type"] === "call");

  await region(popup).getByRole("tab", { name: "Actions" }).click();
  await region(popup)
    .getByRole("button", { name: `M: Menu for ${TITLE}` })
    .click();
  await popup.getByRole("menuitem", { name: "Pick", exact: true }).click();
  const dialog = popup.getByRole("dialog", { name: "Pick" });
  await expect(dialog.getByLabel("Tab")).toHaveValue("actions");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => calls().length).toBe(1);
  expect(calls()[0]).toMatchObject({ command: "demo.pick", args: ["actions"] });
  expect(harness.problems).toEqual([]);
});

const renameView = (count: number): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  body: [
    {
      type: "tabs",
      tabs: [
        {
          type: "tab",
          id: "overview",
          label: "Overview",
          body: [
            {
              type: "text",
              lines: [{ spans: [{ text: `Count: ${count}`, fg: null, bg: null, bold: false }] }],
            },
          ],
        },
        { type: "tab", id: "actions", label: "Actions", body: [] },
      ],
    },
  ],
  menu: [
    {
      label: "Rename",
      command: "demo.rename",
      prompt: [
        {
          name: "tab",
          label: "Tab",
          choices: [
            { value: "overview", label: "Overview page", fill: "Front" },
            { value: "actions", label: "Actions page" },
          ],
          default_selected_tab: true,
        },
        { name: "label", label: "New label", default_from: "tab" },
      ],
    },
  ],
});

test("a popped-out window's text field starts on the fill of the tab shown in its own tab", async ({
  page,
}) => {
  const harness = await start(page, renameView);
  const popup = await popOut(page);
  const popupSocket = harness.sockets[1];
  if (popupSocket === undefined) throw new Error("no popup socket");
  const calls = (): Record<string, unknown>[] =>
    popupSocket.received.filter((message) => message["type"] === "call");

  await region(popup)
    .getByRole("button", { name: `M: Menu for ${TITLE}` })
    .click();
  await popup.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const dialog = popup.getByRole("dialog", { name: "Rename" });
  await expect(dialog.getByLabel("New label")).toHaveValue("Front");
  await dialog.getByLabel("Tab").selectOption("actions");
  await expect(dialog.getByLabel("New label")).toHaveValue("Actions page");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => calls().length).toBe(1);
  expect(calls()[0]).toMatchObject({ command: "demo.rename", args: ["actions", "Actions page"] });
  expect(harness.problems).toEqual([]);
});

test("a popped-out window reports the tab it shows on its own socket", async ({ page }) => {
  const harness = await start(page, renameView);
  const popup = await popOut(page);
  const popupSocket = harness.sockets[1];
  if (popupSocket === undefined) throw new Error("no popup socket");
  const tabs = (): string[] =>
    popupSocket.received
      .filter((message) => message["type"] === "tab_selected")
      .map((message) => `${String(message["topic"])}:${String(message["tab"])}`);

  await expect.poll(tabs).toEqual(["test.alpha:overview"]);
  await region(popup).getByRole("tab", { name: "Actions" }).click();
  await expect.poll(tabs).toEqual(["test.alpha:overview", "test.alpha:actions"]);
  expect(harness.problems).toEqual([]);
});

const multiView = (count: number): Record<string, unknown> => ({
  v: 1,
  type: "view",
  title: TITLE,
  body: [
    {
      type: "text",
      lines: [{ spans: [{ text: `Count: ${count}`, fg: null, bg: null, bold: false }] }],
    },
  ],
  menu: [
    {
      label: "Pick channels",
      command: "demo.channels",
      args: ["m"],
      prompt: [
        {
          name: "channels",
          label: "Channels",
          choices: [
            { value: "chat", label: "Chat" },
            { value: "tell", label: "Tell" },
            { value: "gossip", label: "Gossip" },
          ],
          default: ["chat", "tell"],
          multiple: true,
        },
      ],
    },
  ],
});

test("a popped-out window's checkbox list opens in its own tab and sends the ticked values there", async ({
  page,
}) => {
  const harness = await start(page, multiView);
  const popup = await popOut(page);
  const popupSocket = harness.sockets[1];
  const mainSocket = harness.sockets[0];
  if (popupSocket === undefined || mainSocket === undefined) throw new Error("no sockets");
  const calls = (): Record<string, unknown>[] =>
    popupSocket.received.filter((message) => message["type"] === "call");

  await region(popup)
    .getByRole("button", { name: `M: Menu for ${TITLE}` })
    .click();
  await popup.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  const dialog = popup.getByRole("dialog", { name: "Pick channels" });
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dialog.getByRole("checkbox", { name: "Tell" }).uncheck();
  await dialog.getByRole("checkbox", { name: "Gossip" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => calls().length).toBe(1);
  expect(calls()[0]).toMatchObject({ command: "demo.channels", args: ["m", "chat", "gossip"] });
  expect(mainSocket.received.filter((message) => message["type"] === "call")).toHaveLength(0);
  expect(harness.problems).toEqual([]);
});
