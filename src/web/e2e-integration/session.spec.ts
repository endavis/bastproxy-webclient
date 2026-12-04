import { expect, test } from "@playwright/test";

import { PASSWORD, login, runCommand } from "./proxy";

test("an ended session shows the login dialog and the link logs in again", async ({ page }) => {
  // The proxy closes the socket cleanly when it ends the sessions; make it look like a drop, so
  // the page checks its login the way it does after a lost connection.
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    const server = ws.connectToServer();
    server.onClose(() => ws.close({ code: 1006 }));
  });
  await login(page, PASSWORD);
  await runCommand(page, "#bp.core.web.logout");

  const dialog = page.getByRole("dialog", { name: "Login expired" });
  await expect(dialog).toBeVisible();
  const link = dialog.getByRole("link", { name: "Log in" });
  await expect(link).toHaveAttribute("href", "/login?next=/webclient/");
  await expect(link).toBeFocused();

  await link.click();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/webclient\/$/);
  await expect(page.getByLabel("Command")).toBeFocused();
});
