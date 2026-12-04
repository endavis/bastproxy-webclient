import { expect, test, type Page } from "@playwright/test";

import { callRefused, callResult, hello, linkedOutput, linkedReplay } from "./socket";

const link = { command: "demo.go", args: ["north"] };

/** Open the page on a mocked proxy; the returned list collects every call frame it receives. */
async function open(
  page: Page,
  options: { viewOnly?: boolean; replay?: boolean } = {},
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
      ws.send(linkedReplay("old ", "go north", link, " done", "p1"));
    } else {
      ws.send(linkedOutput("exits: ", "go north", link, " end", "r1"));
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
