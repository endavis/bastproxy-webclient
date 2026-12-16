import { expect, test } from "./frames";
import { PASSWORD, login, runCommand, trackProblems } from "./proxy";

const TITLE = "Integration first view";

// Each test has its own browser profile, so the window has no stored state: it is "first".
test("an open_on_first_view provider opens its window on the first data, once", async ({
  page,
}) => {
  const problems = trackProblems(page);
  await login(page, PASSWORD);
  const box = page.getByRole("region", { name: TITLE });

  try {
    // a. empty data opens nothing
    await runCommand(page, "#bp.bpwce2e.followview.firstview none");
    await expect(box).toHaveCount(0);

    // b. the first data opens the window
    await runCommand(page, "#bp.bpwce2e.followview.firstview 1");
    await expect(box).toBeVisible();

    // c. after the user closes it, new data leaves it closed
    await page.getByRole("button", { name: `Close ${TITLE}` }).click();
    await expect(box).toHaveCount(0);
    await runCommand(page, "#bp.bpwce2e.followview.firstview 2");
    await expect(page.getByLabel("Command")).toBeFocused();
    await expect(box).toHaveCount(0);
  } finally {
    // d. put the provider back as it was
    await runCommand(page, "#bp.bpwce2e.followview.firstview none");
  }
  expect(problems).toEqual([]);
});
