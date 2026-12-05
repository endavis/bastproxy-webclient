import { expect, test } from "@playwright/test";

import { PASSWORD, VIEW_PASSWORD, login, openWindow, trackProblems } from "./proxy";

test("a full session can send and the proxy's version shows in About", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await expect(page.getByLabel("Command")).toBeEnabled();
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toContainText(/Proxy\s*\d+\.\d+/);
  expect(problems).toEqual([]);
});

test("a view-only session can watch but not send", async ({ page }) => {
  await login(page, VIEW_PASSWORD);
  await expect(
    page.getByText("This session is view only: it can watch but not send."),
  ).toBeVisible();
  await expect(page.getByLabel("Command")).toBeDisabled();
  await openWindow(page, "Integration menu");
  const region = page.getByRole("region", { name: "Integration menu" });
  await page.getByRole("button", { name: "M: Menu for Integration menu" }).click();
  await page.getByRole("menuitem", { name: "Greet" }).click();
  await expect(region.getByRole("status")).toContainText("this session cannot run commands");
});

test("About lists the fixture plugin package with its link and a dev tag", async ({ page }) => {
  await login(page, PASSWORD);
  await expect(page.getByLabel("Command")).toBeEnabled();
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "About" }).click();
  const dialog = page.getByRole("dialog", { name: "About" });
  await expect(dialog).toContainText("0.0.1.dev1+gfixture");
  await expect(dialog.getByRole("link", { name: /home page$/ }).first()).toHaveAttribute(
    "href",
    "https://github.com/endavis/bastproxy-webclient",
  );
  await expect(dialog.locator(".dev").first()).toBeVisible();
});
