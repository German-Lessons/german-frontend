import { expect, test } from "@playwright/test";
test("Teacher builds and publishes practice for a student", async ({
  page: p,
}) => {
  await p.goto("/teacher/exercises");
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await btn("Create exercise").click();
  await p.getByLabel("Title", { exact: true }).fill("A new phrase");
  await p.getByLabel("Topic", { exact: true }).fill("Shopping");
  await p.getByRole("combobox", { name: /^Type/ }).selectOption("Short answer");
  await p.getByLabel("Question text").fill("Translate the word bread.");
  await p.getByLabel("Correct answer").fill("Brot");
  await btn("Add question").click();
  await btn("Delete question 2").click();
  await btn("Preview").click();
  await expect(
    p.getByText("Translate the word bread.", { exact: true }),
  ).toBeVisible();
  await btn("Close preview").click();
  await btn("Publish").click();
  await expect(p.getByRole("heading", { name: "A new phrase" })).toBeVisible();
  await p.goto("/student/exercises");
  await btn("Start exercise").first().click();
  await p.getByLabel("Your answer").fill("Brot");
  await btn("Submit exercise").click();
  await btn("Submit answers").click();
  await expect(p.getByText("Ausgezeichnet!")).toBeVisible();
  await btn("Try again").click();
  await expect(p.getByLabel("Your answer")).toHaveValue("");
});
test("Signup validation and profile editing", async ({ page: p }) => {
  await p.goto("/signup");
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await btn("Sign up").click();
  await expect(p.getByText("Enter a valid email address.")).toBeVisible();
  await p.getByLabel("Full name").fill("Alex Demo");
  await p.getByLabel("Email").fill("alex@example.com");
  await p.getByLabel("Password").fill("test-only");
  await btn("Sign up").click();
  await expect(p.getByRole("heading", { name: "Hallo, Alex!" })).toBeVisible();
  await p.goto("/profile");
  await btn("Edit profile").click();
  await p.getByLabel("Name", { exact: true }).fill("Avery Demo");
  await btn("Save changes").click();
  await expect(p.getByRole("heading", { name: "Avery Demo" })).toBeVisible();
});
