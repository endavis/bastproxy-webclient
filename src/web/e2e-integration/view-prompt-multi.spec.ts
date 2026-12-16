import type { Page } from "@playwright/test";

import { expect, test } from "./frames";
import { PASSWORD, login, openWindow, trackProblems } from "./proxy";

const TITLE = "Integration menu";

async function openItem(page: Page, item: string): Promise<void> {
  await openWindow(page, TITLE);
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

test("a checkbox list starts on its default ticks, takes All and None and sends the ticked values in order", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Pick channels");
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  const group = dialog.getByRole("group", { name: "Channels (optional)" });
  await expect(group.getByRole("checkbox")).toHaveCount(5);
  await expect(group.getByRole("checkbox", { name: "Chat" })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Tell" })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Gossip" })).not.toBeChecked();

  await dialog.getByRole("button", { name: "All" }).click();
  await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(5);
  await dialog.getByRole("button", { name: "None" }).click();
  await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await group.getByRole("checkbox", { name: "Ooc" }).check();
  await group.getByRole("checkbox", { name: "Gossip" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 3: picked, gossip, ooc",
  );
  await expect(page.getByLabel("Command")).toBeFocused();
  expect(problems).toEqual([]);
});

test("an optional checkbox list with nothing ticked sends only the fixed args", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Pick channels");
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  await dialog.getByRole("button", { name: "None" }).click();
  await expect(dialog.getByRole("button", { name: "OK" })).toBeEnabled();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 1: picked",
  );
  expect(problems).toEqual([]);
});

test("the checkbox list follows the source dropdown's fill until a box is changed", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Edit captures");
  const dialog = page.getByRole("dialog", { name: "Edit captures" });
  const tab = dialog.getByLabel("Tab", { exact: true });
  const ticked = dialog.getByRole("checkbox", { checked: true });
  await expect(tab).toHaveValue("all");
  await expect(ticked).toHaveCount(5);
  await tab.selectOption("chat");
  await expect(ticked).toHaveCount(1);
  await expect(dialog.getByRole("checkbox", { name: "Chat" })).toBeChecked();
  await tab.selectOption("none");
  await expect(ticked).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "OK" })).toBeDisabled();
  await tab.selectOption("chat");
  await dialog.getByRole("checkbox", { name: "Newbie" }).check();
  await tab.selectOption("all");
  await expect(ticked).toHaveCount(2);
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 4: captures, all, chat, newbie",
  );
  expect(problems).toEqual([]);
});

test("a source choice's options list only its subset, hide ticks on the rest and send only listed ticks", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openItem(page, "Edit captures by tab");
  const dialog = page.getByRole("dialog", { name: "Edit captures by tab" });
  const tab = dialog.getByLabel("Tab", { exact: true });
  const boxes = dialog.getByRole("checkbox");
  await expect(tab).toHaveValue("all");
  await expect(boxes).toHaveCount(5);
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(5);

  await tab.selectOption("social");
  await expect(boxes).toHaveCount(3);
  await expect(dialog.getByRole("checkbox", { name: "Newbie" })).toHaveCount(0);
  await expect(dialog.getByRole("checkbox", { name: "Chat" })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Tell" })).not.toBeChecked();

  await tab.selectOption("noise");
  await expect(boxes).toHaveCount(2);
  await expect(dialog.getByRole("checkbox", { name: "Newbie" })).not.toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Chat" })).toHaveCount(0);

  await tab.selectOption("off");
  await expect(boxes).toHaveCount(0);
  await expect(dialog.getByText("Nothing to choose for this pick.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "OK" })).toBeEnabled();

  // A tick edit stops the pick resetting the boxes; the hidden ticks must still not be sent.
  await tab.selectOption("all");
  await dialog.getByRole("checkbox", { name: "Ooc" }).uncheck();
  await tab.selectOption("social");
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(3);
  // Newbie was ticked under "all" but hidden under "social", so it does not come back ticked.
  await tab.selectOption("noise");
  await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await dialog.getByRole("checkbox", { name: "Ooc" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 3: bytab, noise, ooc",
  );
  expect(problems).toEqual([]);
});

test("cancelling a checkbox list, with Cancel or Escape, runs nothing", async ({ page }) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  const dialog = page.getByRole("dialog", { name: "Pick channels" });
  await openItem(page, "Pick channels");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Command")).toBeFocused();
  await expect(page.getByRole("status", { name: "Link result" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a popped-out view asks in its own tab and the result shows on the main page", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  await openWindow(page, TITLE);
  await page.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await page.getByRole("menuitem", { name: "Layer ▸", exact: true }).click();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Pop out", exact: true }).click(),
  ]);
  const popupProblems = trackProblems(popup);
  await popup.getByRole("button", { name: `M: Menu for ${TITLE}` }).click();
  await popup.getByRole("menuitem", { name: "Pick channels", exact: true }).click();
  const dialog = popup.getByRole("dialog", { name: "Pick channels" });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await dialog.getByRole("checkbox", { name: "Tell" }).uncheck();
  await dialog.getByRole("checkbox", { name: "Ooc" }).check();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status", { name: "Link result" })).toContainText(
    "Received 3: picked, chat, ooc",
  );
  await popup.getByRole("button", { name: `Return ${TITLE} to the main page` }).click();
  await expect(page.getByRole("region", { name: TITLE })).toBeVisible();
  expect(popupProblems).toEqual([]);
  expect(problems).toEqual([]);
});
