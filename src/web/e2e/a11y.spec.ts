import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  callResult,
  hello,
  layoutProxy,
  linkedOutput,
  type OutputLinkTarget,
  output,
  pluginProxy,
  snapshot,
  viewOnlyError,
} from "./socket";
import { openWindowMenu, toggleWindow } from "./windowMenu";

// axe reports text with a 1:1 contrast ratio (black on black) as "incomplete", not as a
// violation, since such text may be hidden on purpose. Here nothing is hidden on purpose, so an
// incomplete colour-contrast result fails too.
const violations = async (page: Page): Promise<{ id: string; targets: string[] }[]> => {
  const results = await new AxeBuilder({ page }).analyze();
  const unclear = results.incomplete.filter((result) => result.id === "color-contrast");
  return [...results.violations, ...unclear].map((result) => ({
    id: result.id,
    targets: result.nodes.map((node) => node.target.join(" ")),
  }));
};

test("axe finds nothing on a connected page with output and a prompt", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(output("a line of output", { record: "r1" }));
    ws.send(output("HP 10> ", { prompt: true, record: "r2" }));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await expect(page.getByRole("log")).toContainText("HP 10>");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing when the visitor is not logged in", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.close({ code: 4001 });
  });
  await page.goto("/");
  await expect(page.getByText("Not logged in?")).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing on a view-only session", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(output("watching", { record: "r1" }));
    ws.send(viewOnlyError());
  });
  await page.goto("/");
  await expect(page.getByText("This session is view only: it can watch")).toBeVisible();
  await expect(page.getByLabel("Command")).toBeDisabled();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing when scrolled up with the jump button", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    for (let index = 0; index < 200; index += 1) {
      ws.send(output(`line ${index}`, { record: `r${index}` }));
    }
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("line 199");
  await page.getByRole("log").evaluate((element) => {
    element.scrollTop = 0;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect(page.getByRole("button", { name: "Jump to newest" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Help menu open", async ({ page }) => {
  // The menu covers the top of the output, and axe cannot judge the contrast of text a popup
  // covers, so this page has no output lines.
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Help" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the About dialog open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(output("a line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("a line of output");
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  await expect(page.getByRole("dialog", { name: "About" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a data window open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(
          snapshot(message.topic, { hp: 10, items: ["a", "b"], rows: [{ id: 1 }, { id: 2 }] }),
        );
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    ws.send(output("a line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("a line of output");
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a data window's Font and Type submenus open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, { hp: 10, items: ["a", "b"] }));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  await dragLeft(page);
  await openWindowMenu(page, "test.alpha", "Appearance", "Font");
  await page.getByRole("menuitem", { name: "Type" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Sans-serif" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a hinted data window open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, { target: "a test target", ends: 4_000_000_000 }));
      }
    });
    ws.send(
      hello("9.9", ["test.quest"], {
        "test.quest": {
          title: "Test quest",
          fields: [
            { name: "target", label: "Target" },
            { name: "ends", label: "Time left" },
          ],
          countdown: ["ends"],
          open_on_change: true,
        },
      }),
    );
    ws.send(output("a line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("a line of output");
  await toggleWindow(page, "Test quest");
  await expect(page.getByRole("region", { name: "Test quest" })).toContainText("Time left");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a window menu open, closed and with Auto off", async ({ page }) => {
  // The open list covers part of the window body, and axe cannot judge the contrast of text a
  // popup covers, so the window has no data text (null, and no empty text in the hints).
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, null));
      }
    });
    ws.send(
      hello("9.9", ["test.quest"], {
        "test.quest": {
          title: "Test quest",
          fields: [
            { name: "target", label: "Target" },
            { name: "ends", label: "Time left" },
          ],
          countdown: ["ends"],
          open_on_change: true,
        },
      }),
    );
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "Test quest");
  await expect(page.getByRole("region", { name: "Test quest" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await openWindowMenu(page, "Test quest", "Auto");
  await expect(page.getByRole("menuitemcheckbox", { name: "Auto open/hide" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole("menuitemcheckbox", { name: "Auto open/hide" }).click();
  await openWindowMenu(page, "Test quest", "Auto");
  await expect(page.getByRole("menuitemcheckbox", { name: "Auto open/hide" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a shaded data window", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, { hp: 10, items: ["a", "b"] }));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    ws.send(output("a line of output", { record: "r1" }));
  });
  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("a line of output");
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  await page.getByRole("button", { name: "Shade test.alpha" }).click();
  await expect(page.getByRole("button", { name: "Restore test.alpha" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a centred view open", async ({ page }) => {
  const view = {
    v: 1,
    type: "view",
    title: "Grid",
    center: true,
    body: [
      {
        type: "text",
        lines: [
          { spans: [{ text: "a#b", fg: null, bg: null, bold: false }] },
          { spans: [{ text: "ccc", fg: null, bg: null, bold: false }] },
        ],
      },
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "Grid" })).toContainText("a#b");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with an open details section and a copy span", async ({ page }) => {
  const plain = { fg: null, bg: null, bold: false };
  const view = {
    v: 1,
    type: "view",
    title: "Sections",
    body: [
      {
        type: "details",
        summary: { spans: [{ text: "Server status", ...plain, bold: true }] },
        body: [
          { type: "text", lines: [{ spans: [{ text: "Uptime: 3 days", ...plain }] }] },
          {
            type: "details",
            summary: { spans: [{ text: "Inner section", ...plain }] },
            body: [{ type: "text", lines: [{ spans: [{ text: "deep text", ...plain }] }] }],
            open: true,
          },
        ],
        open: true,
      },
      {
        type: "text",
        lines: [{ spans: [{ text: "localhost:9999", ...plain, copy: "localhost:9999" }] }],
      },
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  const box = page.getByRole("region", { name: "Sections" });
  await expect(box).toContainText("deep text");
  await expect(box.getByRole("button", { name: "localhost:9999" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a view's items in an open window menu", async ({ page }) => {
  const view = {
    v: 1,
    type: "view",
    title: "Menu view",
    body: [],
    menu: [
      { label: "Auto mode", command: "demo:auto.toggle", checked: true },
      { label: "Reset", command: "demo:reset", args: ["now"] },
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await page.getByRole("button", { name: "M: Menu for Menu view" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Auto mode" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Reset" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Layouts load submenu open", async ({ page }) => {
  await layoutProxy(page, { layouts: { Combat: { version: 1, windows: {} } } });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Layouts" }).click();
  await page.getByRole("menuitem", { name: "Load" }).click();
  await expect(page.getByRole("menuitem", { name: "Combat" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Save layout dialog open", async ({ page }) => {
  await layoutProxy(page, { layouts: { Combat: { version: 1, windows: {} } } });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Layouts" }).click();
  await page.getByRole("menuitem", { name: "Save as..." }).click();
  const dialog = page.getByRole("dialog", { name: "Save layout" });
  await dialog.getByLabel("Layout name").fill("Combat");
  await expect(dialog).toContainText("is replaced");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with an output link and its result shown", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as Record<string, unknown>;
      if (message["type"] === "call") ws.send(callResult(message["id"], "went north"));
    });
    ws.send(hello());
    ws.send(linkedOutput("exits: ", "go north", { command: "demo.go" }, " end", "r1"));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText("went north");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a link's prompt dialog open, including its gap note", async ({
  page,
}) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(
      linkedOutput(
        "exits: ",
        "go north",
        {
          command: "demo.go",
          args: ["north"],
          prompt: [
            { name: "a", label: "First", placeholder: "text" },
            { name: "b", label: "Second", required: false },
            { name: "c", label: "Third", required: false, default: "x" },
          ],
        },
        " end",
        "r1",
      ),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByLabel("First")).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await dialog.getByLabel("First").fill("one");
  await expect(dialog).toContainText("Fill the empty field");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a prompt dropdown open, required and optional", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(
      linkedOutput(
        "exits: ",
        "go north",
        {
          command: "demo.go",
          prompt: [
            {
              name: "a",
              label: "Way",
              choices: [
                { value: "n", label: "North" },
                { value: "s", label: "South" },
              ],
            },
            {
              name: "b",
              label: "Speed",
              required: false,
              choices: [{ value: "f", label: "Fast" }],
            },
          ],
        },
        " end",
        "r1",
      ),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByLabel("Way")).toBeFocused();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a prompt text field filled from a dropdown", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(
      linkedOutput(
        "exits: ",
        "go north",
        {
          command: "demo.go",
          prompt: [
            {
              name: "a",
              label: "Way",
              choices: [
                { value: "n", label: "North", fill: "Northward" },
                { value: "s", label: "South", fill: "" },
              ],
            },
            { name: "b", label: "Note", required: false, default_from: "a" },
          ],
        },
        " end",
        "r1",
      ),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByLabel("Way")).toBeFocused();
  await expect(dialog.getByLabel("Note (optional)")).toHaveValue("Northward");
  expect(await violations(page)).toEqual([]);
  await dialog.getByLabel("Way").selectOption("s");
  await expect(dialog.getByLabel("Note (optional)")).toHaveValue("");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a badge in the title bar and display-only menu items open", async ({
  page,
}) => {
  const view = {
    v: 1,
    type: "view",
    title: "Badge view",
    body: [
      { type: "text", lines: [{ spans: [{ text: "body", fg: null, bg: null, bold: false }] }] },
    ],
    // Palette 9 (red) is a chip with black text, which clears the contrast whatever the proxy picks.
    badge: [{ text: "NOEXP", fg: 9, bg: null, bold: true }],
    menu: [
      { label: "Greeting is Hello", checked: true },
      { label: "Info" },
      { label: "Reset", command: "demo:reset" },
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  const window = page.getByRole("region", { name: "Badge view, NOEXP" });
  await expect(window.locator(".badge")).toHaveText("NOEXP");
  expect(await violations(page)).toEqual([]);
  await window.getByRole("button", { name: "M: Menu for Badge view" }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "Greeting is Hello" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with packages and a dev tag in About", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(
      hello("9.9.dev1+gabc", [], undefined, false, [
        { name: "cookbook", version: "0.2.0.dev3+gabc1234", url: "https://example.org/cookbook" },
        { name: "tools", version: "2.0.0" },
      ]),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toContainText("cookbook");
  await expect(dialog.locator(".dev")).toHaveCount(3);
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the About table and a package without a url", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(
      hello("9.9", [], undefined, false, [
        { name: "cookbook", version: "0.2.0.dev3+gabc1234", url: "https://example.org/cookbook" },
        { name: "nolink", version: "1.0.0" },
      ]),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog.getByRole("table")).toBeVisible();
  await expect(dialog.getByRole("row", { name: /^nolink/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with link tooltips on output, a view and its menu", async ({ page }) => {
  const view = {
    v: 1,
    type: "view",
    title: "Hint view",
    body: [
      {
        type: "text",
        lines: [
          {
            spans: [
              {
                text: "view link",
                fg: null,
                bg: null,
                bold: false,
                link: { command: "demo:go", hint: "#bp.demo.go" },
              },
            ],
          },
        ],
      },
    ],
    menu: [
      { label: "Run", command: "demo:run", args: ["x"], hint: "#bp.demo.run x" },
      { label: "Info" },
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, view));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
    ws.send(
      linkedOutput(
        "exits: ",
        "go north",
        { command: "demo.go", hint: "#bp.demo.go" },
        " end",
        "r1",
      ),
    );
  });
  await page.goto("/");
  await toggleWindow(page, "test.alpha");
  const viewLink = page.getByRole("button", { name: "view link", exact: true });
  await expect(viewLink).toHaveAttribute("title", "#bp.demo.go");
  await expect(viewLink).toHaveAttribute("aria-description", "#bp.demo.go");
  await expect(page.getByRole("button", { name: "go north", exact: true })).toHaveAttribute(
    "title",
    "#bp.demo.go",
  );
  await page.getByRole("button", { name: "M: Menu for Hint view" }).click();
  const run = page.getByRole("menuitem", { name: "Run", exact: true });
  await expect(run).toHaveAttribute("title", "#bp.demo.run x");
  await expect(run).toHaveAttribute("aria-description", "#bp.demo.run x");
  await expect(page.getByRole("menuitem", { name: "Info", exact: true })).not.toHaveAttribute(
    "title",
  );
  expect(await violations(page)).toEqual([]);
});

/** Drag the window to the left, so the nested menu lists open beside it and not over its text. */
async function dragLeft(page: Page): Promise<void> {
  await page.getByRole("group", { name: /test\.alpha window/ }).hover();
  await page.mouse.down();
  await page.mouse.move(40, 120, { steps: 5 });
  await page.mouse.up();
}

async function dataWindow(page: Page): Promise<void> {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as { type: string; topic?: string };
      if (message.type === "subscribe" && message.topic !== undefined) {
        ws.send(snapshot(message.topic, { hp: 10, items: ["a", "b"] }));
      }
    });
    ws.send(hello("9.9", ["test.alpha"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "test.alpha");
  await expect(page.getByRole("region", { name: "test.alpha" })).toContainText("hp");
  await dragLeft(page);
}

test("axe finds nothing with the Windows list and a window's Options open", async ({ page }) => {
  await dataWindow(page);
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "test.alpha ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Options ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Appearance ▸", exact: true })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with Appearance and the Color list, separator included, open", async ({
  page,
}) => {
  await dataWindow(page);
  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await expect(page.getByRole("menuitem", { name: "Reset all colours" })).toBeVisible();
  await expect(page.getByRole("separator")).toHaveCount(1);
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a window that has a custom colour and a transparency", async ({
  page,
}) => {
  await dataWindow(page);
  await openWindowMenu(page, "test.alpha", "Appearance", "Color");
  await page
    .getByRole("menuitem", { name: "Background – Currently: Default ▸", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Choose..." }).click();
  await page.locator('input[type="color"]').fill("#102030");
  await openWindowMenu(page, "test.alpha", "Appearance", "Transparency");
  await page.getByRole("menuitemcheckbox", { name: "25%" }).click();
  await expect(page.getByRole("region", { name: "test.alpha" })).toHaveCSS(
    "background-color",
    "rgba(16, 32, 48, 0.75)",
  );
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Appearance dialog open on Global", async ({ page }) => {
  await dataWindow(page);
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Appearance..." }).click();
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Scope")).toHaveValue("global");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Clear all window overrides confirmation showing", async ({
  page,
}) => {
  await dataWindow(page);
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("menuitem", { name: "Appearance..." }).click();
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  await dialog.getByRole("button", { name: "Clear all window overrides" }).click();
  await expect(dialog.getByRole("alertdialog")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the Appearance dialog on a window with Use global unticked", async ({
  page,
}) => {
  await dataWindow(page);
  await openWindowMenu(page, "test.alpha", "Appearance");
  await page.getByRole("menuitem", { name: "Customize..." }).click();
  const dialog = page.getByRole("dialog", { name: "Appearance" });
  await expect(dialog.getByLabel("Scope")).toHaveValue("window:test.alpha");
  await dialog.getByLabel("Use global Text colour").uncheck();
  await expect(dialog.getByLabel("Text colour", { exact: true })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a plugin window open on each tab", async ({ page }) => {
  await pluginProxy(page);
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Plugins" }).click();
  await page.getByRole("menuitem", { name: "plugins.core ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Web" }).click();
  const box = page.getByRole("region", { name: "Web plugin" });
  await expect(box.getByLabel("port", { exact: true })).toHaveValue("80");
  expect(await violations(page)).toEqual([]);
  await box.getByRole("tab", { name: "Commands" }).click();
  await expect(box).toContainText("#bp.plugins.core.web.status");
  expect(await violations(page)).toEqual([]);
  await box.getByRole("tab", { name: "Help" }).click();
  await expect(box).toContainText("serves the web client");
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing on an extra plugin tab with a link result", async ({ page }) => {
  await pluginProxy(page, { tabs: true });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Plugins" }).click();
  await page.getByRole("menuitem", { name: "plugins.core ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Web" }).click();
  const box = page.getByRole("region", { name: "Web plugin" });
  await box.getByRole("tab", { name: "API" }).click();
  await expect(box).toContainText("Functions of the web plugin");
  expect(await violations(page)).toEqual([]);
  await box.getByRole("button", { name: "Show the API" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "The API listing ran",
  );
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with a command's Help section open", async ({ page }) => {
  await pluginProxy(page);
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await page.getByRole("button", { name: "Plugins" }).click();
  await page.getByRole("menuitem", { name: "plugins.core ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: "Web" }).click();
  const box = page.getByRole("region", { name: "Web plugin" });
  await box.getByRole("tab", { name: "Commands" }).click();
  await box.locator("details.more summary").first().click();
  await box.locator("details.more summary").nth(1).click();
  await expect(box.locator("details.more[open]")).toHaveCount(2);
  expect(await violations(page)).toEqual([]);
});

const multiLink = (count: number): OutputLinkTarget => ({
  command: "demo.go",
  prompt: [
    {
      name: "a",
      label: "Channels",
      choices: Array.from({ length: count }, (_, index) => ({
        value: `c${String(index)}`,
        label: `Channel ${String(index)}`,
      })),
      default: ["c0"],
      multiple: true,
    },
  ],
});

test("axe finds nothing with a checkbox list open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(linkedOutput("exits: ", "go north", multiLink(4), " end", "r1"));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByRole("group", { name: "Channels" })).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "Channel 0" })).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await dialog.getByRole("button", { name: "None" }).click();
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  expect(await violations(page)).toEqual([]);
});

// Rows scrolled out of the list's own box lie under the buttons below it; axe cannot tell the box
// clips them and reports their colour contrast as incomplete ("partially obscured"). The
// violations themselves are still checked.
test("axe finds no violation with a 100-choice checkbox list open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(linkedOutput("exits: ", "go north", multiLink(100), " end", "r1"));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByRole("checkbox")).toHaveCount(100);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((result) => result.id)).toEqual([]);
  const unclear = results.incomplete.filter((result) => result.id === "color-contrast");
  const targets = unclear.flatMap((result) => result.nodes.map((node) => node.target.join(" ")));
  expect(targets.every((target) => target.startsWith(".tick:nth-child("))).toBe(true);
});

test("axe finds nothing with a prompt colour picker open", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(hello());
    ws.send(
      linkedOutput(
        "exits: ",
        "go north",
        {
          command: "demo.go",
          prompt: [{ name: "c", label: "Colour", kind: "colour", default: "@R" }],
        },
        " end",
        "r1",
      ),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "go north" }).click();
  const dialog = page.getByRole("dialog", { name: "go north" });
  await expect(dialog.getByRole("radio", { name: "Bright red (@R)", exact: true })).toBeFocused();
  expect(await violations(page)).toEqual([]);
});

/** A mocked proxy with the local map, answering the mapper's requests with one made-up action. */
async function mapProxy(page: Page): Promise<void> {
  const room = (uid: string, x: number, exits: unknown[]): Record<string, unknown> => ({
    uid,
    name: `Room ${uid}`,
    terrain: "road",
    pos: { x, y: 0, z: 0 },
    flags: [],
    markers: [],
    exits,
  });
  const local = {
    uid: "1",
    depth: 10,
    layout: "stored",
    colors: { road: "#336699", "": "#222222" },
    rooms: [
      room("1", 0, [
        { dir: "e", touid: "2", unexplored: false },
        { dir: "cave", touid: "2", unexplored: false },
      ]),
      room("2", 1, []),
    ],
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.onMessage((data) => {
      const message = JSON.parse(String(data)) as Record<string, unknown>;
      if (message["type"] === "subscribe") {
        ws.send(snapshot(String(message["topic"]), local));
      } else if (message["type"] === "request") {
        const reply =
          message["name"] === "client.mapper.actions"
            ? {
                actions: [
                  {
                    name: "setsign",
                    label: "Set sign",
                    args: [
                      { name: "exit", label: "Exit", type: "exit", required: true },
                      {
                        name: "level",
                        label: "Level",
                        type: "int",
                        required: true,
                        min: 1,
                        max: 9,
                      },
                      { name: "text", label: "Text", type: "text", required: false },
                      { name: "lit", label: "Lit", type: "bool", required: false },
                    ],
                  },
                ],
              }
            : {};
        ws.send(
          JSON.stringify({
            v: 1,
            type: "response",
            id: message["id"],
            name: message["name"],
            ok: true,
            data: reply,
          }),
        );
      }
    });
    ws.send(hello("9.9", ["client.mapper.local"]));
  });
  await page.goto("/");
  await expect(page.getByText("Connected to proxy 9.9")).toBeVisible();
  await toggleWindow(page, "Local Map");
  await expect(page.getByRole("region", { name: "Local Map" }).locator("g.room")).toHaveCount(2);
}

test("axe finds nothing with the map's room menu and its exit submenu open", async ({ page }) => {
  await mapProxy(page);
  await page
    .getByRole("region", { name: "Local Map" })
    .locator('g.room[data-uid="1"] rect')
    .click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Set sign", exact: true })).toBeVisible();
  await page.getByRole("menuitem", { name: "Delete exit ▸", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "cave -> 2", exact: true })).toBeVisible();
  // The menu covers the map's room labels, and axe cannot judge the contrast of text a popup
  // covers, so the map is left out here. The other two tests check it with a dialog open.
  const results = await new AxeBuilder({ page }).exclude("svg").analyze();
  expect(results.violations.map((result) => result.id)).toEqual([]);
  expect(results.incomplete.filter((result) => result.id === "color-contrast")).toEqual([]);
});

test("axe finds nothing with a plugin action's form open", async ({ page }) => {
  await mapProxy(page);
  await page
    .getByRole("region", { name: "Local Map" })
    .locator('g.room[data-uid="1"] rect')
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Set sign", exact: true }).click();
  const form = page.getByRole("dialog", { name: /Set sign/ });
  await form.getByLabel("Level").fill("12");
  await form.getByRole("button", { name: "Run" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the delete room confirmation open", async ({ page }) => {
  await mapProxy(page);
  await page
    .getByRole("region", { name: "Local Map" })
    .locator('g.room[data-uid="2"] rect')
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete room...", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Delete room 2 Room 2?" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("axe finds nothing with the map zoomed out and moved, its buttons and Center Map showing", async ({
  page,
}) => {
  await mapProxy(page);
  const map = page.getByRole("region", { name: "Local Map" });
  await map.hover();
  await map.getByRole("button", { name: "Zoom out" }).click();
  await map.getByRole("button", { name: "Zoom out" }).click();
  const box = await map.locator("svg").boundingBox();
  if (box === null) throw new Error("not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height - 20, { steps: 5 });
  await page.mouse.up();
  await expect(map.getByRole("button", { name: "Center Map" })).toBeVisible();
  // Axe cannot judge the text drawn on the room boxes of the svg: the other map tests leave it out.
  const results = await new AxeBuilder({ page }).exclude("svg").analyze();
  expect(results.violations.map((result) => result.id)).toEqual([]);
  expect(results.incomplete.filter((result) => result.id === "color-contrast")).toEqual([]);
});

test("axe finds nothing with the map's zoom buttons hidden until hover or focus", async ({
  page,
}) => {
  await mapProxy(page);
  await page.mouse.move(2, 2);
  const results = await new AxeBuilder({ page }).exclude("svg").analyze();
  expect(results.violations.map((result) => result.id)).toEqual([]);
});
