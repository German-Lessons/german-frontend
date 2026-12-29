import { expect, test } from "@playwright/test";

test("Video narration and per-word pronunciation stay independent", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Capture speech requests without relying on installed system voices.
    window.speechSynthesis.speak = (utterance) => {
      const { text, rate, lang } = utterance;
      document.body.dataset.speech = JSON.stringify([text, Number(rate.toFixed(2)), lang]);
    };
    window.speechSynthesis.cancel = () => {
      delete document.body.dataset.speech;
    };
  });
  await page.goto("/student/lessons/3");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const speech = (word: string, rate = 0.78) =>
    expect(page.locator("body")).toHaveAttribute(
      "data-speech",
      JSON.stringify([word, rate, "de-DE"]),
    );
  await expect(button("Play video")).toBeVisible();
  await expect(button("Play audio")).toHaveCount(0);
  for (const word of [
    "der Bahnhof",
    "die Fahrkarte",
    "der Zug",
    "die U-Bahn",
  ]) {
    await expect(button("Normal pronunciation for " + word)).toBeVisible();
    await expect(button("Slow pronunciation for " + word)).toBeVisible();
    await expect(button("Replay " + word)).toBeVisible();
  }
  await button("Play video").click();
  await speech("der Bahnhof");
  await speech("die Fahrkarte");
  await button("Pause video").click();
  await expect(page.locator("body")).not.toHaveAttribute("data-speech");
  await button("Play video").click();
  await speech("die Fahrkarte");
  await button("Slow pronunciation for der Zug").click();
  await speech("der Zug", 0.5);
  await expect(button("Play video")).toBeVisible();
  await button("Normal pronunciation for die U-Bahn").click();
  await speech("die U-Bahn");
  await button("Replay der Zug").click();
  await speech("der Zug", 0.5);
  await button("Replay die U-Bahn").click();
  await speech("die U-Bahn");
  await page.screenshot({ path: ".tmp/vocabulary.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page
    .getByRole("heading", { name: "Vocabulary", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".tmp/vocabulary-mobile.png" });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
