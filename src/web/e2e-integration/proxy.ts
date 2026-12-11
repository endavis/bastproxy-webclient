import { expect, type Page } from "@playwright/test";

/** Read a variable `doit web_integration` sets; fail naming it when it is missing. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} is not set; run this suite with \`uv run doit web_integration\`.`);
  }
  return value;
}

/** The proxy's full password; empty until the suite runs, so importing never throws. */
export const PASSWORD = process.env["BPWC_INTEGRATION_PASSWORD"] ?? "";
/** The proxy's view password: a session started with it is view-only. */
export const VIEW_PASSWORD = process.env["BPWC_INTEGRATION_VIEW_PASSWORD"] ?? "";

/** Log in through the real form, as a user does, and land on the client with its socket open. */
export async function login(page: Page, password: string): Promise<void> {
  await page.goto("/webclient/");
  await expect(page).toHaveURL(/\/login\?next=\/webclient\//);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/webclient\/$/);
  await expect(page.getByLabel("Command")).toBeVisible();
  // The input shows before the socket opens, and a command typed in that gap is not sent.
  await expect(page.getByRole("status").filter({ hasText: /^Connected/ })).toBeVisible();
}

/** Type a command into the input and send it. */
export async function runCommand(page: Page, command: string): Promise<void> {
  const input = page.getByLabel("Command");
  await input.fill(command);
  await input.press("Enter");
}

/** Open a data window: Window > Windows > <title> > Enable, the menu lists the windows by title. */
export async function openWindow(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: `${title} ▸`, exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Enable" }).click();
}

/** Collect the page's uncaught errors and console errors. */
export function trackProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  return problems;
}
