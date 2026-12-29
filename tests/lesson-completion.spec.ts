import { expect, test } from "@playwright/test";

test("Finishing, confirming and reviewing a vocabulary lesson", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const bar = page.getByRole("progressbar");
  const video = page.getByRole("slider", { name: "Video position" });
  const again = button("Learn again");
  const confirm = button("Mark as complete");
  const lesson = page
    .getByRole("article")
    .filter({ hasText: "Unterwegs in Berlin" });
  await page.goto("/student/lessons/3");
  await expect(bar).toHaveAttribute("aria-valuenow", "45");
  await expect(confirm).toBeVisible();
  await expect(again).toHaveCount(0);
  await button("Play video").click();
  await expect(video).toHaveValue("20", { timeout: 30000 });
  await expect(
    page.getByText("Video completed", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("100% complete")).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await expect(confirm).toBeVisible();
  await expect(again).toBeVisible();
  await video.press("Home");
  await expect(bar).toHaveAttribute("aria-valuenow", "100");

  await page.goto("/student/lessons");
  await expect(lesson.getByText("In progress", { exact: true })).toBeVisible();
  await lesson.getByRole("link", { name: "Continue" }).click();
  await expect(video).toHaveValue("20");
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await confirm.click();
  await expect(
    page.getByText("Lesson completed", { exact: true }),
  ).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await again.click();
  await expect(video).toHaveValue("0");
  await expect(page.getByText("Reviewing lesson")).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "0");
  await expect(again).toHaveCount(0);

  await page.goto("/student/lessons");
  await expect(lesson.getByText("Completed", { exact: true })).toBeVisible();
  await lesson.getByRole("link", { name: "Review lesson" }).click();
  await expect(page.getByText("Reviewing lesson")).toBeVisible();
  await button("Play video").click();
  await video.press("End");
  await expect(again).toBeVisible();
  await confirm.click();
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await expect(
    page.getByText("Lesson completed", { exact: true }),
  ).toBeVisible();
});

test("Learn again also works before the lesson is finalized", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/student/lessons/4");
  const slider = page.getByRole("slider");
  await slider.press("End");
  const again = page.getByRole("button", { name: "Learn again" });
  await again.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .getByRole("progressbar")
        .evaluate(
          (bar) => bar.firstElementChild?.clientWidth === bar.clientWidth,
        ),
    )
    .toBe(true);
  await page.screenshot({ path: ".tmp/video-finished.png" });
  await again.click();
  await expect(slider).toHaveValue("0");
  await expect(page.getByText("Reviewing lesson")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mark as complete" }),
  ).toBeVisible();
  await expect(again).toHaveCount(0);
});
