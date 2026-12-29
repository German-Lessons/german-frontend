import { test, expect, Page } from "@playwright/test";

const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });

test("Login and signup both show the animated pixel bicycle mascot scene", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto("/login");
  await expect(p.getByTestId("mascot-bicycle-scene")).toBeVisible();
  await btn(p, "Next greeting").click();
  await btn(p, "Replay animation").click();
  await btn(p, "Pause animations").click();
  await expect(p.locator("html")).toHaveAttribute("data-mascot-motion", "off");
  await btn(p, "Resume animations").click();
  await expect(p.locator("html")).toHaveAttribute("data-mascot-motion", "on");

  await p.goto("/signup");
  await expect(p.getByTestId("mascot-bicycle-scene")).toBeVisible();
  await expect(
    p.getByText("Starte jetzt deine Reise mit DeutschHub."),
  ).toBeVisible();
});

test("Floating companion speech bubble, tip cycling, animation toggle, and Fino chat handoff", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto("/student");
  await expect(p.getByRole("heading", { name: /Hallo,/ })).toBeVisible();

  // Motivational asset renders on student dashboard.
  const motImg = p.locator(
    'img[src="/assets/mascot/mascot-motivational/du-schaffst-das.webp"]',
  );
  await expect(motImg).toBeVisible();
  await expect
    .poll(() => motImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);

  // Close auto-shown desktop welcome bubble if open, then toggle explicitly.
  const bubble = p.getByRole("region", {
    name: "DeutschHub Maskottchen Nachricht",
  });
  if (await bubble.isVisible()) {
    await btn(p, "Nachricht schließen").click();
  }
  await btn(p, "DeutschHub Maskottchen").click();
  await expect(bubble).toBeVisible();

  // Cycle message and pause/resume nonessential animations.
  await btn(p, "Nächster Tipp").click();
  await btn(p, "Animationen pausieren").click();
  await expect(p.locator("html")).toHaveAttribute("data-mascot-motion", "off");
  await btn(p, "Animationen aktivieren").click();
  await expect(p.locator("html")).toHaveAttribute("data-mascot-motion", "on");

  // Escape closes speech bubble.
  await p.keyboard.press("Escape");
  await expect(bubble).toHaveCount(0);

  // Hand off cleanly to existing Fino chat drawer.
  await btn(p, "DeutschHub Maskottchen").click();
  await btn(p, "Chat with Fino").click();
  await expect(
    p.getByRole("dialog", { name: "Chat with Fino" }),
  ).toBeVisible();
  await p.keyboard.press("Escape");
});

test("Lesson studying and celebrating illustrations load cleanly", async ({
  page: p,
}) => {
  await p.goto("/student/lessons/3");
  const studyImg = p.locator(
    'img[src="/assets/mascot/mascot-studying/studying-desk.webp"]',
  );
  await expect(studyImg).toBeVisible();
  await expect
    .poll(() => studyImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);

  await btn(p, "Mark as complete").click();
  const celebrateImg = p.locator(
    'img[src="/assets/mascot/mascot-celebrating/celebrating-lesson.webp"]',
  );
  await expect(celebrateImg).toBeVisible();
  await expect
    .poll(() =>
      celebrateImg.evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(p.getByText("Super gemacht!")).toBeVisible();
});

test("Thinking vocabulary illustration renders on exercises page", async ({
  page: p,
}) => {
  await p.goto("/student/exercises");
  const thinkingImg = p.locator(
    'img[src="/assets/mascot/mascot-thinking/thinking-vocab.webp"]',
  );
  await expect(thinkingImg).toBeVisible();
  await expect
    .poll(() =>
      thinkingImg.evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test("Graded tests completely suppress all mascot elements", async ({
  page: p,
}) => {
  await p.goto("/student/graded-tests");
  await expect(p.locator("[data-mascot-floating]")).toHaveCount(0);
  await expect(btn(p, "DeutschHub Maskottchen")).toHaveCount(0);
  await expect(p.locator('img[src*="/assets/mascot/"]')).toHaveCount(0);

  await p.goto("/student/graded-tests/graded-1");
  await expect(p.locator("[data-mascot-floating]")).toHaveCount(0);
  await expect(btn(p, "DeutschHub Maskottchen")).toHaveCount(0);
  await expect(p.locator('img[src*="/assets/mascot/"]')).toHaveCount(0);
});

test("Mobile floating speech bubble fits 375px viewport with no overflow", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/student");
  await expect(p.getByRole("heading", { name: /Hallo,/ })).toBeVisible();
  await btn(p, "DeutschHub Maskottchen").click();
  await expect(
    p.getByRole("region", { name: "DeutschHub Maskottchen Nachricht" }),
  ).toBeVisible();
  expect(
    await p.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
