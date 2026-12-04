import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** A proxy whose socket upgrade is refused: the page's socket closes without any hello. */
async function refuseSocket(page: Page, sockets: { count: number }): Promise<void> {
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    sockets.count += 1;
    ws.close({ code: 1006 });
  });
}

test("an expired session shows a dialog with a link to the login page", async ({ page }) => {
  const sockets = { count: 0 };
  await refuseSocket(page, sockets);
  await page.route("**/data/", (route) => route.fulfill({ status: 401, body: "login" }));
  await page.goto("/");

  const dialog = page.getByRole("dialog", { name: "Login expired" });
  await expect(dialog).toBeVisible();
  const link = dialog.getByRole("link", { name: "Log in" });
  await expect(link).toHaveAttribute("href", "/login?next=/");
  await expect(link).toBeFocused();
  await expect(page.getByRole("status")).toContainText("Login expired");

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  // No more reconnect attempts once the login is known to be gone.
  const seen = sockets.count;
  await page.waitForTimeout(1500);
  expect(sockets.count).toBe(seen);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("status").getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/login?next=/",
  );
});

test("a valid session keeps reconnecting and shows no dialog", async ({ page }) => {
  const sockets = { count: 0 };
  await refuseSocket(page, sockets);
  await page.route("**/data/", (route) => route.fulfill({ status: 200, body: "ok" }));
  await page.goto("/");

  await expect.poll(() => sockets.count).toBeGreaterThan(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
