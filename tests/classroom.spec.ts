import { test, expect } from "@playwright/test";
test("Mobile teacher uploads a lecture and publishes an assignment", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await p.goto("/login");
  await btn("Demo Teacher").click();
  await btn("Open navigation").click();
  await p.getByRole("dialog").getByRole("link", { name: "Lectures" }).click();
  await btn("Upload lecture").click();
  await p.getByLabel("Title", { exact: true }).fill("Am Flughafen");
  await p.getByLabel("Topic", { exact: true }).fill("Travel");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "flight.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Wo ist der Flughafen?"),
    });
  await btn("Publish").click();
  await expect(p.getByRole("heading", { name: "Am Flughafen" })).toBeVisible();
  await btn("Open navigation").click();
  await p
    .getByRole("dialog")
    .getByRole("link", { name: "Assignments" })
    .click();
  await btn("Create assignment").click();
  await p.getByLabel("Title", { exact: true }).fill("Holiday plans");
  await p.getByLabel("Topic", { exact: true }).fill("Travel");
  await p.getByLabel("Description").fill("Write a short travel itinerary.");
  await btn("Publish").click();
  await expect(p.getByRole("heading", { name: "Holiday plans" })).toBeVisible();
  await btn("Profile menu").click();
  await expect(p.getByRole("menuitem")).toHaveText(["My profile", "Log out"]);
  await p.getByRole("menuitem", { name: "Log out" }).click();
  await btn("Demo VIT Student").click();
  await btn("Open navigation").click();
  await p.getByRole("dialog").getByRole("link", { name: "Lessons" }).click();
  await expect(p.getByRole("heading", { name: "Am Flughafen" })).toBeVisible();
  const lesson = p.getByRole("article").filter({ hasText: "Am Flughafen" });
  // Wait for the previous page's smooth scroll to finish before tapping.
  await expect.poll(() => p.evaluate(() => window.scrollY)).toBe(0);
  await lesson.getByRole("link", { name: "Start lesson" }).click();
  await expect(p.getByRole("heading", { level: 1, name: "Am Flughafen" })).toBeVisible();
  await expect(
    p.getByRole("link", { name: "Download flight.txt" }),
  ).toBeVisible();
  await btn("Open navigation").click();
  await p
    .getByRole("dialog")
    .getByRole("link", { name: "Assignments" })
    .click();
  await expect(p.getByRole("heading", { name: "Holiday plans" })).toBeVisible();
});
