import type { WebSocketRoute } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, runCommand } from "./proxy";

test("a command typed while reconnecting is refused, kept, and sent once Connected", async ({
  page,
}) => {
  // The first socket goes to the real proxy. After it is dropped, the next one is held with no
  // hello, as a reconnect that has not finished, until the test lets it through.
  const first: WebSocketRoute[] = [];
  const held: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    if (first.length === 0) {
      first.push(ws);
      ws.connectToServer();
      return;
    }
    held.push(ws);
  });
  await login(page, PASSWORD);
  await runCommand(page, "#bp.test.cookbook.links");
  const log = page.getByRole("log");
  await expect(log).toContainText("Click to greet Ann");
  const before = await log.getByText("Click to greet Ann").count();

  first[0]?.close({ code: 1006 });
  await expect(
    page.getByRole("status").filter({ hasText: /Reconnecting|Connecting/ }),
  ).toBeVisible();
  await expect.poll(() => held.length).toBeGreaterThan(0);

  const input = page.getByLabel("Command");
  await runCommand(page, "#bp.test.cookbook.links");
  await expect(input).toHaveValue("#bp.test.cookbook.links");
  await expect(page.getByText("Not sent: the connection is not open.")).toBeVisible();

  held[held.length - 1]?.connectToServer();
  await expect(page.getByRole("status").filter({ hasText: /^Connected/ })).toBeVisible();
  // Nothing reached the proxy while it was held: the output has not grown.
  await expect(log.getByText("Click to greet Ann")).toHaveCount(before);
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(log.getByText("Click to greet Ann")).toHaveCount(before + 1);
});

test("a plugin window's Run says it was not sent while reconnecting", async ({ page }) => {
  const plugin = "Plugin cookbook";
  const first: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    if (first.length === 0) {
      first.push(ws);
      ws.connectToServer();
    }
  });
  await login(page, PASSWORD);
  await page.getByRole("button", { name: "Plugins" }).click();
  const groups = page.getByRole("menuitem", { name: /▸$/ });
  const count = await groups.count();
  for (let index = 0; index < count; index += 1) {
    await groups.nth(index).click();
    const item = page.getByRole("menuitem", { name: plugin, exact: true });
    if (await item.isVisible()) {
      await item.click();
      break;
    }
  }
  const box = page.getByRole("region", { name: `${plugin} plugin` });
  await box.getByRole("tab", { name: "Commands" }).click();
  first[0]?.close({ code: 1006 });
  await expect(
    page.getByRole("status").filter({ hasText: /Reconnecting|Connecting/ }),
  ).toBeVisible();
  await box
    .getByRole("button", { name: /^Run #bp\.test\.cookbook\./ })
    .first()
    .click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Not sent: the connection is not open.",
  );
});
