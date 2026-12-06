import type { Page } from "@playwright/test";

/** Window > Windows > <topic> > Enable: opens a closed window and closes an open one. */
export async function toggleWindow(page: Page, topic: string): Promise<void> {
  await page.getByRole("button", { name: "Window" }).click();
  await page.getByRole("menuitem", { name: "Windows ▸", exact: true }).click();
  await page.getByRole("menuitem", { name: `${topic} ▸`, exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Enable" }).click();
}

/** Open the window's own menu and then each group in `path`, in order. */
export async function openWindowMenu(page: Page, topic: string, ...path: string[]): Promise<void> {
  await page.getByRole("button", { name: `M: Menu for ${topic}` }).click();
  for (const label of path) {
    await page.getByRole("menuitem", { name: `${label} ▸`, exact: true }).click();
  }
}
