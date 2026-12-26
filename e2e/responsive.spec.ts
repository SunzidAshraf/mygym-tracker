import { test, expect } from "@playwright/test";

test("wide layouts and navigation adapt without losing workout edits", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const size = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button")).toHaveCount(6);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      )
      .toBe(0);
    const box = (await nav.boundingBox())!;
    if (width >= 1000) {
      expect(box.x).toBe(0);
      expect(box.height).toBe(height);
      expect(box.width).toBeLessThan(width / 3);
    } else expect(box.y + box.height).toBeCloseTo(height, 0);
  };
  await page.goto("/");
  await click("Explore demo");
  await size(1440, 900);
  await expect(page.locator(".outlift:visible")).toHaveCount(1);
  await expect(page.locator(".recentWorkouts")).toBeVisible();
  await expect(page.locator(".dashboard .today")).toBeVisible();
  await page.screenshot({ path: "docs/desktop.png" });
  await click("Progress");
  await click("All time");
  await size(810, 1080);
  const cards = page.locator(".charts > .panel:not(.summaryGrid)");
  const a = (await cards.first().boundingBox())!;
  const b = (await cards.nth(1).boundingBox())!;
  expect(a.y).toBe(b.y);
  expect(b.x).toBeGreaterThan(a.x + a.width);
  await page.screenshot({ path: "docs/tablet.png" });
  await click("Workout");
  await click("Chest & Triceps");
  await size(1180, 820);
  const history = page.getByLabel("Bench Press history");
  await expect(history.locator(".pastSet").first()).toBeVisible();
  const block = (await page
    .locator(".exercisePair .block")
    .first()
    .boundingBox())!;
  expect((await history.boundingBox())!.x).toBeGreaterThan(
    block.x + block.width,
  );
  const notes = page.getByLabel("Bench Press notes");
  await notes.fill("Keep this entry");
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [719, 860],
    [720, 1024],
    [1000, 768],
    [1920, 1080],
    [320, 568],
  ]) {
    await size(w, h);
    await expect(history).toHaveCount(w >= 720 ? 1 : 0);
    await expect(notes).toHaveValue("Keep this entry");
  }
  await page.reload();
  await expect(notes).toHaveValue("Keep this entry");
});
