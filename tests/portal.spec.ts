import { test, expect, Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function visit(p: Page, url: string, title: string) {
  await p.goto(url);
  await expect(p.getByRole("heading", { name: title }).first()).toBeVisible();
}
test("Student demo, chat, lesson, timed test and result", async ({
  page: p,
}) => {
  await p.goto("/");
  await button(p, "Try demo").click();
  await button(p, "Demo VIT Student").click();
  await expect(p.getByRole("heading", { name: /Hallo,/ })).toBeVisible();
  await p.screenshot({ path: ".tmp/student.png" });
  if (!(await button(p, "Chat with Fino").isVisible())) {
    await button(p, "DeutschHub Maskottchen").click();
  }
  await button(p, "Chat with Fino").click();
  await button(p, "How do I say hello?").click();
  await expect(p.getByText(/during the day/)).toBeVisible();
  await button(p, "Clear chat").click();
  await p.keyboard.press("Escape");
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await p.getByRole("link", { name: "Continue learning" }).press("Enter");
  await button(p, "Mark as complete").click();
  await expect(p.getByText("Sehr gut!")).toBeVisible();
  await p.getByRole("link", { name: "Practice tests", exact: true }).click();
  await p.getByText("Start test").first().click();
  await p.getByLabel("der", { exact: true }).check();
  await button(p, "Next").click();
  await p.getByPlaceholder("Your answer").fill("mit");
  await button(p, "Next").click();
  await p.getByPlaceholder("Your answer").fill("die Fahrkarte");
  await button(p, "Submit test").click();
  await button(p, "Submit answers").click();
  await expect(p.getByText("4 / 4")).toBeVisible();
  await p.reload();
  await expect(p.getByText("4 / 4")).toBeVisible();
});
test("Submit, log in as a teacher, grade and review", async ({ page: p }) => {
  await visit(p, "/student/assignments", "Assignments");
  await button(p, "View details").first().click();
  await p.locator("input[type=file]").setInputFiles({
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Hallo Berlin"),
  });
  await button(p, "Submit assignment").click();
  await button(p, "Confirm submission").click();
  await button(p, "Done").click();
  await button(p, "Profile menu").click();
  await expect(p.getByRole("menuitem")).toHaveText(["My profile", "Log out"]);
  await p.getByRole("menuitem", { name: "Log out" }).click();
  await p.getByLabel("Email", { exact: true }).fill("teacher@example.com");
  await p.getByLabel("Password", { exact: true }).fill("test-only");
  await button(p, "Log in").click();
  await expect(p.getByRole("heading", { name: /Guten Tag/ })).toBeVisible();
  await p.screenshot({ path: ".tmp/teacher.png" });
  await p.getByRole("link", { name: "Review submissions" }).click();
  await button(p, "View work").first().click();
  await expect(p.getByText("Download sample.txt")).toBeVisible();
  await p.getByLabel("Marks out of 100").fill("89");
  await p.getByLabel("Feedback").fill("Excellent sentence structure.");
  await button(p, "Save grade").click();
  await expect(p.getByText("Grade saved")).toBeVisible();
  await button(p, "Profile menu").click();
  await p.getByRole("menuitem", { name: "Log out" }).click();
  await button(p, "Demo VIT Student").click();
  await p.getByRole("link", { name: "Assignments", exact: true }).click();
  await button(p, "View feedback").first().click();
  await expect(p.getByText("Excellent sentence structure.")).toBeVisible();
});
test("Teacher creates, publishes, edits and deletes a draft exam", async ({
  page: p,
}) => {
  await visit(p, "/teacher/exams", "Exam schedule");
  await button(p, "Add exam").click();
  await p.getByLabel("Subject").fill("A1 listening final");
  await p.getByLabel("Location or mode").fill("Online");
  await button(p, "Save draft").click();
  await button(p, "Publish").first().click();
  await button(p, "Confirm").click();
  await expect(p.getByText(/Mock notification/)).toBeVisible();
  await visit(p, "/student/exams", "Exam schedule");
  await expect(p.getByText("A1 listening final")).toBeVisible();
  await visit(p, "/teacher/exams", "Exam schedule");
  await button(p, "Edit A1 listening final").click();
  await p.getByLabel("Subject").fill("A1 listening retake");
  await button(p, "Save changes").click();
  await button(p, "Delete A1 listening retake").click();
  await button(p, "Confirm").click();
  await expect(p.getByText("A1 listening retake", { exact: true })).toHaveCount(
    0,
  );
});
test("Mobile portal pages fit the viewport", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 812 });
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const role of ["teacher", "student"]) {
    for (const part of [
      "",
      role === "teacher" ? "/lectures" : "/lessons",
      "/assignments",
      "/tests",
      "/exercises",
      "/exams",
      "/profile",
      role === "teacher" ? "/submissions" : "/lessons/3",
    ]) {
      const path = "/" + role + part;
      await p.goto(path);
      await expect(p.locator("main h1").first()).toBeVisible();
      expect
        .soft(await p.evaluate(() => document.body.scrollWidth), path)
        .toBeLessThanOrEqual(375);
      if (!part || part === "/submissions")
        await p.screenshot({
          path: ".tmp/" + role + part.replace("/", "-") + "-mobile.png",
        });
    }
  }
  expect(errors).toEqual([]);
});
