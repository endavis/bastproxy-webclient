import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";

import {
  callRefused,
  callResult,
  hello,
  linkedOutput,
  linkedReplay,
  output,
  type OutputLinkTarget,
} from "./socket";

const link = { command: "demo.go", args: ["north"] };

/** Open the page on a mocked proxy; the returned list collects every call frame it receives. */
async function open(
  page: Page,
  options: { viewOnly?: boolean; replay?: boolean; link?: OutputLinkTarget } = {},
): Promise<Record<string, unknown>[]> {
  const calls: Record<string, unknown>[] = [];
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] !== "call") return;
      calls.push(message);
      ws.send(
        options.viewOnly === true
          ? callRefused(message["id"], "this session is view only")
          : callResult(message["id"], "went north"),
      );
    });
    ws.send(hello("9.9", [], undefined, options.viewOnly ?? false));
    if (options.replay === true) {
      ws.send(linkedReplay("old ", "go north", options.link ?? link, " done", "p1"));
    } else {
      ws.send(linkedOutput("exits: ", "go north", options.link ?? link, " end", "r1"));
    }
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("go north");
  return calls;
}

test("a click on an output link sends its call, shows the result and refocuses the input", async ({
  page,
}) => {
  const calls = await open(page);
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["north"] });
  await expect(page.getByLabel("Command")).toBeFocused();
});

test("Enter on a focused output link sends its call", async ({ page }) => {
  const calls = await open(page);
  await page.getByRole("button", { name: "go north" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
});

test("a drag that starts on an output link selects no text", async ({ page }) => {
  await open(page);
  const box = await page.getByRole("button", { name: "go north" }).boundingBox();
  if (box === null) throw new Error("the link has no box");
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 40, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const selected = (await page.evaluate("String(window.getSelection())")) as string;
  expect(selected).toBe("");
});

test("a view-only session shows the proxy's refusal", async ({ page }) => {
  const calls = await open(page, { viewOnly: true });
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "this session is view only",
  );
  expect(calls).toHaveLength(1);
});

test("a replayed line keeps its link", async ({ page }) => {
  const calls = await open(page, { replay: true });
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
});

/** Click the link and wait for its result to show. */
async function showResult(page: Page): Promise<void> {
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
}

test("the link result clears on the next command the user sends", async ({ page }) => {
  await open(page);
  await showResult(page);
  await page.getByLabel("Command").fill("look");
  await page.getByLabel("Command").press("Enter");
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
});

test("the link result clears on the next output the proxy sends", async ({ page }) => {
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/ws$/, (ws) => {
    sockets.push(ws);
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "call") ws.send(callResult(message["id"], "went north"));
    });
    ws.send(hello());
    ws.send(linkedOutput("exits: ", "go north", link, " end", "r1"));
  });
  await page.goto("/");
  await showResult(page);
  sockets[0]?.send(output("a new line", { record: "r2" }));
  await expect(page.getByRole("log")).toContainText("a new line");
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
});

test("the link result clears on the dismiss button", async ({ page }) => {
  await open(page);
  await showResult(page);
  await page.getByRole("button", { name: "Dismiss link result" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
});

test("an output link shows its hint as a tooltip and a description, named by its text", async ({
  page,
}) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello("9.9"));
    ws.send(linkedOutput("a ", "with hint", { ...link, hint: "#bp.demo.go north" }, " ", "r1"));
    ws.send(linkedOutput("b ", "no hint", link, " ", "r2"));
  });
  await page.goto("/");
  const hinted = page.getByRole("button", { name: "with hint", exact: true });
  await expect(hinted).toHaveAttribute("title", "#bp.demo.go north");
  await expect(hinted).toHaveAttribute("aria-description", "#bp.demo.go north");
  const bare = page.getByRole("button", { name: "no hint", exact: true });
  await expect(bare).toHaveAttribute("title", "demo.go north");
  await expect(bare).toHaveAttribute("aria-description", "demo.go north");
});

test("a click on an output link with a menu open closes the menu and keeps typing in the input", async ({
  page,
}) => {
  // Plain lines before the link push it below the menu, which opens over the top of the log.
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "call") ws.send(callResult(message["id"], "went north"));
    });
    ws.send(hello());
    for (let i = 0; i < 12; i++) ws.send(output(`filler ${i}`, { record: `f${i}` }));
    ws.send(linkedOutput("exits: ", "go north", link, " end", "r1"));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("go north");
  await page.getByRole("button", { name: "View" }).click();
  await expect(page.getByRole("menu")).toHaveCount(1);
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByLabel("Command")).toBeFocused();
  await page.keyboard.type("abc");
  await expect(page.getByLabel("Command")).toHaveValue("abc");
});

test("a press on an output link keeps the caret in the input so typing continues", async ({
  page,
}) => {
  await open(page);
  const input = page.getByLabel("Command");
  await input.focus();
  await page.keyboard.type("ab");
  const box = await page.getByRole("button", { name: "go north" }).boundingBox();
  if (box === null) throw new Error("the link has no box");
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  // Between the press and the release the caret must still be in the input, as the user left it.
  await expect(input).toBeFocused();
  const caret = await input.evaluate(
    (el: {
      selectionStart: number | null;
      selectionEnd: number | null;
      ownerDocument: { getSelection(): { rangeCount: number } | null };
    }) => ({
      ranges: el.ownerDocument.getSelection()?.rangeCount,
      start: el.selectionStart,
      end: el.selectionEnd,
    }),
  );
  expect(caret).toEqual({ ranges: 1, start: 2, end: 2 });
  await page.keyboard.type("cd");
  await page.mouse.up();
  await expect(input).toBeFocused();
  await page.keyboard.type("ef");
  await expect(input).toHaveValue("abcdef");
});

const prompting: OutputLinkTarget = {
  command: "demo.go",
  args: ["north"],
  prompt: [{ name: "steps", label: "Steps", default: "2" }],
};

test("an output link with a prompt asks first and sends one call with the typed value", async ({
  page,
}) => {
  const calls = await open(page, { link: prompting });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByLabel("Steps")).toBeFocused();
  await expect(dialog.getByLabel("Steps")).toHaveValue("2");
  expect(calls).toHaveLength(0);
  await dialog.getByLabel("Steps").fill("5");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["north", "5"] });
  await expect(page.getByLabel("Command")).toBeFocused();
});

const choosing: OutputLinkTarget = {
  command: "demo.go",
  prompt: [
    {
      name: "way",
      label: "Way",
      choices: [
        { value: "north", label: "Northward" },
        { value: "south", label: "Southward" },
      ],
      default: "south",
    },
  ],
};

test("an output link's dropdown starts on its default and sends the chosen value", async ({
  page,
}) => {
  const calls = await open(page, { link: choosing });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  const way = dialog.getByLabel("Way");
  await expect(way).toBeFocused();
  await expect(way).toHaveValue("south");
  expect(calls).toHaveLength(0);
  await way.selectOption("north");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["north"] });
});

const renaming: OutputLinkTarget = {
  command: "demo.go",
  prompt: [
    {
      name: "way",
      label: "Way",
      choices: [
        { value: "north", label: "Northward", fill: "N" },
        { value: "south", label: "Southward" },
      ],
    },
    { name: "note", label: "Note", default_from: "way" },
  ],
};

test("an output link's text field starts on the first fill and follows the dropdown", async ({
  page,
}) => {
  const calls = await open(page, { link: renaming });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByLabel("Note")).toHaveValue("N");
  await dialog.getByLabel("Way").selectOption("south");
  await expect(dialog.getByLabel("Note")).toHaveValue("Southward");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["south", "Southward"] });
});

// A newer proxy may add a key to a choice; this client ignores it and keeps the item (#188).
// Core's schema rejects unknown choice keys at the source, so the frame is mocked here.
const futureChoice = {
  command: "demo.go",
  prompt: [
    {
      name: "way",
      label: "Way",
      choices: [
        { value: "north", label: "Northward", future_key: 1 },
        { value: "south", label: "Southward" },
      ],
    },
  ],
} as unknown as OutputLinkTarget;

test("an output link whose choice carries an unknown key still asks and sends the value", async ({
  page,
}) => {
  const calls = await open(page, { link: futureChoice });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await dialog.getByLabel("Way").selectOption("south");
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["south"] });
});

test("cancelling an output link's prompt sends nothing and shows no result", async ({ page }) => {
  const calls = await open(page, { link: prompting });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(calls).toHaveLength(0);
});

const capturing: OutputLinkTarget = {
  command: "demo.go",
  args: ["north"],
  prompt: [
    {
      name: "way",
      label: "Way",
      choices: [
        { value: "all", label: "Everything", fill: ["a", "b", "c"] },
        { value: "first", label: "First only", fill: ["a"] },
      ],
    },
    {
      name: "chans",
      label: "Channels",
      required: false,
      choices: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
        { value: "c", label: "Gamma" },
      ],
      default_from: "way",
      multiple: true,
    },
  ],
};

test("an output link's checkbox list starts on the first fill, follows the dropdown and sends the ticked values", async ({
  page,
}) => {
  const calls = await open(page, { link: capturing });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await dialog.getByLabel("Way").selectOption("first");
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(1);
  await dialog.getByRole("checkbox", { name: "Gamma" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["north", "first", "a", "c"] });
});

test("cancelling an output link's checkbox list sends nothing", async ({ page }) => {
  const calls = await open(page, { link: capturing });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(calls).toHaveLength(0);
});

const subsetting: OutputLinkTarget = {
  command: "demo.go",
  args: ["north"],
  prompt: [
    {
      name: "way",
      label: "Way",
      choices: [
        { value: "all", label: "Everything", fill: ["a", "b", "c"] },
        { value: "ac", label: "Alpha and Gamma", fill: ["a"], options: ["a", "c"] },
        { value: "b", label: "Beta only", fill: [], options: ["b"] },
      ],
    },
    {
      name: "chans",
      label: "Channels",
      required: false,
      choices: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
        { value: "c", label: "Gamma" },
      ],
      default_from: "way",
      multiple: true,
    },
  ],
};

test("an output link's checkbox list shows only the picked choice's subset and sends only its ticks", async ({
  page,
}) => {
  const calls = await open(page, { link: subsetting });
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByRole("checkbox")).toHaveCount(3);
  await dialog.getByLabel("Way").selectOption("ac");
  await expect(dialog.getByRole("checkbox")).toHaveCount(2);
  await expect(dialog.getByRole("checkbox", { name: "Beta" })).toHaveCount(0);
  await expect(dialog.getByRole("checkbox", { name: "Alpha" })).toBeChecked();
  await dialog.getByRole("checkbox", { name: "Gamma" }).check();
  await dialog.getByLabel("Way").selectOption("b");
  await expect(dialog.getByRole("checkbox")).toHaveCount(1);
  await expect(dialog.getByRole("checkbox", { name: "Beta" })).not.toBeChecked();
  await dialog.getByLabel("Way").selectOption("ac");
  // The tick on Gamma was hidden while Beta only was picked, so it is gone now.
  await expect(dialog.getByRole("checkbox", { name: "Gamma" })).not.toBeChecked();
  await dialog.getByRole("checkbox", { name: "Alpha" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ command: "demo.go", args: ["north", "ac", "a"] });
});
