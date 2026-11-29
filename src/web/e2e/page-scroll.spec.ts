import { expect, test } from "@playwright/test";

test("the page does not scroll when the output overflows", async ({ page }) => {
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.send(
      JSON.stringify({
        v: 1,
        type: "hello",
        protocol: 1,
        proxy: "9.9",
        connection: "c",
        topics: [],
      }),
    );
    for (let index = 0; index < 200; index += 1) {
      ws.send(
        JSON.stringify({
          v: 1,
          type: "output",
          spans: [{ text: `line ${index}`, fg: null, bg: null, bold: false }],
          prompt: false,
          record: `r${index}`,
        }),
      );
    }
  });

  await page.goto("/");
  await expect(page.getByRole("log")).toContainText("line 199");

  const overflow = await page.evaluate(
    "document.documentElement.scrollHeight - window.innerHeight",
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
