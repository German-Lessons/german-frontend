import { test, expect, Page } from "@playwright/test";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function open(p: Page, path: string) {
  await p.goto(path);
  await expect(p.locator("main h1").first()).toBeVisible();
}
test("General catalog stays separate from classroom data", async ({
  page: p,
}) => {
  await p.goto("/login");
  await expect(p.getByText(/Demo Administrator/)).toHaveCount(0);
  await btn(p, "Demo General Learner").click();
  await expect(
    p.getByRole("heading", { name: "Learning progress" }),
  ).toBeVisible();
  await p.screenshot({ path: ".tmp/general.png" });
  await expect(p.getByText("Assignments", { exact: true })).toHaveCount(0);
  await p.getByRole("link", { name: "Open lesson" }).click();
  await btn(p, "Mark as complete").click();
  await expect(p.getByText("Sehr gut!")).toBeVisible();
  await open(p, "/learner/exercises");
  await btn(p, "Start exercise").first().click();
  await expect(p.getByText(/Which expression/)).toBeVisible();
  await p.goto("/student/assignments");
  await expect(p.getByText("Class access required")).toBeVisible();
});
async function start(p: Page) {
  await open(p, "/student/graded-tests/graded-1");
  await expect(btn(p, "Start test")).toBeDisabled();
  await p.getByRole("checkbox").check();
  await btn(p, "Start test").click();
  await p
    .getByText(/Monitoring active|Fullscreen unavailable/)
    .first()
    .waitFor();
  if (await btn(p, "Start simulation").isVisible())
    await btn(p, "Start simulation").click();
  await expect(p.getByText(/Monitoring active/)).toBeVisible();
  await expect(btn(p, "Chat with Fino")).toHaveCount(0);
  await expect(btn(p, "DeutschHub Maskottchen")).toHaveCount(0);
  await expect(p.locator("[data-mascot-floating]")).toHaveCount(0);
  await p.getByLabel("Guten Morgen", { exact: true }).check();
}
test("Graded activity deduplication, auto-submit, teacher release", async ({
  page: p,
}) => {
  await start(p);
  await p.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(new Event("blur"));
  });
  await expect(p.getByText("First violation warning")).toBeVisible();
  await btn(p, "Continue test").click();
  await p.evaluate(() =>
    document.dispatchEvent(new Event("copy", { cancelable: true })),
  );
  await expect(p.getByText("Second violation warning")).toBeVisible();
  await btn(p, "Continue test").click();
  await p.evaluate(() =>
    document.dispatchEvent(new Event("paste", { cancelable: true })),
  );
  await expect(p.getByText("Result pending")).toBeVisible();
  await expect(
    p.getByText(/Third warning · Test auto-submitted/),
  ).toBeVisible();
  await p.reload();
  await expect(p.getByText("Attempt locked")).toBeVisible();
  await expect(p.getByText("Guten Morgen")).toHaveCount(0);
  await open(p, "/teacher/monitoring");
  await p
    .getByRole("article")
    .filter({ hasText: "Sofia Patel" })
    .getByRole("button")
    .click();
  await expect(p.getByText("Recorded activity · 3")).toBeVisible();
  await btn(p, "Approve AI evaluation").click();
  await p.getByLabel("Marks out of 10", { exact: true }).fill("6");
  await btn(p, "Save final evaluation").click();
  await btn(p, "Publish result").click();
  await btn(p, "Publish now").click();
  await expect(p.getByText("Result published")).toBeVisible();
  await p.goto("/student/graded-tests/graded-1");
  await expect(p.getByText(/Published result · 6/)).toBeVisible();
});
test("Voluntary graded submission and pending result", async ({ page: p }) => {
  await start(p);
  await btn(p, "Next").click();
  await p.getByLabel("Your answer").fill("wohne");
  await btn(p, "Submit test").click();
  await btn(p, "Submit answers").click();
  await expect(p.getByText("Submission successful")).toBeVisible();
  await expect(p.getByText("Result pending")).toBeVisible();
  await expect(p.getByText("Try again")).toHaveCount(0);
});
test("Teacher imports questions and publishes a practice test", async ({
  page: p,
}) => {
  await open(p, "/teacher/tests");
  await btn(p, "Create test").click();
  await p.getByLabel("Title", { exact: true }).fill("Greetings A1");
  await p.getByLabel("Topic", { exact: true }).fill("Introductions");
  await btn(p, "Import questions").click();
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "type,question,options,answer,marks,difficulty,explanation\\nTrue or false,Hallo means hello.,True|False,True,0,Easy,Hallo is informal.".replace(
          "\\n",
          "\n",
        ),
      ),
    });
  await expect(btn(p, "Confirm import")).toBeDisabled();
  await btn(p, "Edit").click();
  await p.getByLabel("Marks", { exact: true }).last().fill("1");
  await btn(p, "Done editing").click();
  await btn(p, "Confirm import").click();
  await btn(p, "Publish").click();
  await expect(p.getByRole("heading", { name: "Greetings A1" })).toBeVisible();
  await open(p, "/student/tests");
  await p
    .getByRole("article")
    .filter({ hasText: "Greetings A1" })
    .getByRole("link")
    .click();
  await p.getByLabel("True", { exact: true }).check();
  await btn(p, "Submit test").click();
  await btn(p, "Submit answers").click();
  await expect(p.getByText(/Hallo is informal/)).toBeVisible();
  await expect(p.getByText("Performance history")).toBeVisible();
});
test("Admin controls, enrolment and logs", async ({ page: p }) => {
  await open(p, "/admin");
  await btn(p, "Open restricted preview").click();
  await expect(p.getByText("Platform activity")).toBeVisible();
  await open(p, "/admin/users");
  await p.getByRole("searchbox").fill("Maya");
  await btn(p, "Deactivate").click();
  await btn(p, "Confirm").click();
  await expect(btn(p, "Activate")).toBeVisible();
  await open(p, "/admin/classes");
  await p.getByRole("button", { name: /GER101/ }).click();
  await btn(p, "Add enrolment").click();
  await btn(p, "Add student").click();
  await btn(p, "Confirm").click();
  await expect(p.getByText(/23 enrolled/)).toBeVisible();
  await open(p, "/admin/logs");
  await expect(p.getByText(/Deactivated Maya/)).toBeVisible();
});
test("New routes fit mobile, charts and notifications render", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.setViewportSize({ width: 375, height: 812 });
  await open(p, "/admin");
  await btn(p, "Open restricted preview").click();
  await expect(p.getByText("Platform activity")).toBeVisible();
  for (const path of [
    "admin/users",
    "admin/classes",
    "admin/permissions",
    "admin/logs",
    "admin/profile",
    "teacher/graded-tests",
    "teacher/classes",
    "teacher/monitoring",
    "teacher/analytics",
    "student/graded-tests",
    "student/graded-tests/graded-1",
    "learner",
    "learner/lessons",
    "learner/lessons/open-0",
    "learner/exercises",
    "learner/profile",
  ]) {
    await open(p, "/" + path);
    expect
      .soft(await p.evaluate(() => document.body.scrollWidth), path)
      .toBeLessThanOrEqual(375);
  }
  await p.getByRole("button", { name: /Notifications,/ }).click();
  await btn(p, "Mark all as read").click();
  await p.getByLabel("Unread only").check();
  await expect(p.getByText("All caught up")).toBeVisible();
  await p.goto("/login");
  await btn(p, "Demo Teacher").click();
  await expect(p.getByText("Teacher dashboard")).toBeVisible();
  await p.setViewportSize({ width: 1440, height: 960 });
  await open(p, "/teacher/analytics");
  await expect(p.locator(".recharts-surface").first()).toBeVisible();
  await p.waitForTimeout(1200);
  await p.screenshot({ path: ".tmp/analytics.png" });
  expect(errors).toEqual([]);
});
