import { expect, test, Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
test("Lecture edit retains multiple new materials and student notices", async ({
  page: p,
}) => {
  await p.goto("/teacher/lectures");
  await button(p, "Edit Unterwegs in Berlin").click();
  await p.locator("input[type=file]").setInputFiles([
    {
      name: "Travel.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("Sample notes"),
    },
    {
      name: "Station.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Wo ist der Bahnhof?"),
    },
  ]);
  await button(p, "Save changes").click();
  await expect(p.getByText(/Updated · Unterwegs/)).toBeVisible();
  await button(p, "Edit Unterwegs in Berlin").click();
  await p.locator("input[type=file]").setInputFiles([
    {
      name: "Berlin.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Guten Tag"),
    },
    {
      name: "Train.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("der Zug"),
    },
  ]);
  await button(p, "Save changes").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  // Mock upload URLs live for the current document. Follow in-app links.
  await button(p, "Profile menu").click();
  await p.getByRole("menuitem", { name: "Log out" }).click();
  await button(p, "Demo VIT Student").click();
  await p.getByRole("link", { name: "Continue learning" }).press("Enter");
  for (const file of ["Station.txt", "Berlin.txt", "Train.txt"])
    await expect(p.getByText("Download " + file)).toBeVisible();
});
test("Student replaces a file and teacher overrides mock feedback", async ({
  page: p,
}) => {
  await p.goto("/student/assignments");
  await button(p, "View details").first().click();
  for (const name of ["one.pdf", "two.pdf"]) {
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name,
        mimeType: "application/pdf",
        buffer: Buffer.from("Sample"),
      });
    await button(p, "Submit assignment").click();
    await button(p, "Confirm submission").click();
    await expect(p.getByText("Download " + name)).toBeVisible();
    if (name === "one.pdf") await button(p, "Resubmit assignment").click();
  }
  await button(p, "Done").click();
  await p.goto("/teacher/submissions");
  await button(p, "View work").first().click();
  await expect(p.getByText(/OCR preview/)).toBeVisible();
  await button(p, "Request manual review").click();
  await button(p, "Approve AI evaluation").click();
  await p.getByLabel("Marks out of 100").fill("90");
  await p.getByLabel("Feedback").fill("Sehr gut!");
  await button(p, "Save grade").click();
  await expect(p.getByText("Grade saved")).toBeVisible();
  await p.goto("/student/assignments");
  await button(p, "View feedback").first().click();
  await expect(p.getByText("Grade · 90/100")).toBeVisible();
});
test("Class selection, performance and missed attempts", async ({
  page: p,
}) => {
  await p.goto("/teacher/classes");
  await p.getByLabel("slots", { exact: true }).selectOption("A1");
  await p.getByRole("button", { name: /GER101/ }).click();
  await p.getByLabel(/Not attempted/).check();
  await button(p, "View profile").first().click();
  await expect(p.getByText("Academic performance")).toBeVisible();
  await expect(
    p.getByRole("dialog").getByText("Not attempted").first(),
  ).toBeVisible();
});
test("Matching and rearrangement questions support student input", async ({
  page: p,
}) => {
  await p.goto("/teacher/tests");
  await button(p, "Create test").click();
  await p.getByLabel("Title", { exact: true }).fill("Hello and goodbye");
  await p.getByLabel("Topic", { exact: true }).fill("Introductions");
  await button(p, "Import questions").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "pairs.csv",
    mimeType: "text/csv",
    buffer:
      Buffer.from(`type,question,options,answer,marks,difficulty,explanation
Matching,Match the words,Hallo|Tschüss,Hello|Bye,2,Easy,Hallo is a greeting.
Sentence rearrangement,Build the sentence,,Ich bin Lea.,2,Easy,The verb comes second.`),
  });
  await button(p, "Confirm import").click();
  await button(p, "Publish").click();
  await expect(
    p.getByRole("heading", { name: "Hello and goodbye" }),
  ).toBeVisible();
  await p.goto("/student/tests");
  await p
    .getByRole("article")
    .filter({ hasText: "Hello and goodbye" })
    .getByRole("link")
    .click();
  await p.getByLabel(/Hallo/).selectOption("Hello");
  await p.getByLabel(/Tschüss/).selectOption("Bye");
  await button(p, "Next").click();
  for (const token of ["Ich", "bin", "Lea."]) await button(p, token).click();
  await button(p, "Submit test").click();
  await button(p, "Submit answers").click();
  await expect(p.getByText("4 / 4")).toBeVisible();
  await button(p, "Try again").click();
  await expect(p.getByText("Match the words")).toBeVisible();
});
