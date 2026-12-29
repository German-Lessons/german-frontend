import { test, expect } from "@playwright/test";
test("Home at desktop and mobile sizes", async ({ page }) => {
  await page.goto("/");
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [1024, 800],
    [320, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    await page.screenshot({ path: ".tmp/home" + width + ".png" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(
    page.getByRole("button", { name: "Demo VIT Student" }),
  ).toBeVisible();
});
