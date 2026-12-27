import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
// Private windows and some test browsers have no private files.
const hasFiles = (p: Page) =>
  p.evaluate(() =>
    navigator.storage.getDirectory().then(
      () => true,
      () => false,
    ),
  );
// Chrome on Android can do this by itself after the phone loses power.
async function loseDatabase(p: Page) {
  await p.goto("/icon-192.png");
  await p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase("mygym-personal");
        request.onsuccess = resolve;
        request.onerror = reject;
        request.onblocked = reject;
      }),
  );
  await p.goto("/");
}
test("a deleted database comes back from the second copy, offline and only once", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  test.skip(!(await hasFiles(p)), "This browser has no private files");
  await p.reload();
  await click(p, "Open my journal");
  await context.setOffline(true);
  await click(p, "Workout");
  await click(p, "Start empty workout");
  await p
    .getByLabel("Add exercise", { exact: true })
    .selectOption({ label: "Bench Press · Weighted" });
  await p.getByLabel("kg 1").fill("50");
  await p.getByLabel("Reps 1").fill("8");
  await click(p, "Complete set 1");
  p.once("dialog", (d) => d.accept());
  await click(p, "Finish workout");
  await click(p, "Done");
  await click(p, "Workout");
  await click(p, "Start empty workout");
  await p.locator("summary").filter({ hasText: "Workout notes" }).click();
  await p.getByLabel("Workout notes").pressSequentially("typed one by one");
  await expect(p.getByText("Saved", { exact: true })).toBeVisible();
  await p.waitForTimeout(500);
  await context.setOffline(false);
  await loseDatabase(p);
  await expect(p.getByText("Your journal is back")).toBeVisible();
  await p.locator("summary").filter({ hasText: "Workout notes" }).click();
  await expect(p.getByLabel("Workout notes")).toHaveValue("typed one by one");
  await click(p, "OK");
  await click(p, "History");
  await p.getByRole("button", { name: /Quick workout/ }).click();
  await expect(p.getByText("50 kg × 8")).toBeVisible();
  await p.reload();
  await expect(p.getByText("In session")).toHaveCount(0);
  await expect(p.getByLabel("Workout notes")).toBeAttached();
  await expect(p.getByText("Your journal is back")).toHaveCount(0);
});
test("two tabs share the second copy without losing the later save", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  test.skip(!(await hasFiles(p)), "This browser has no private files");
  await click(p, "Open my journal");
  await click(p, "Customize Home");
  const second = await context.newPage();
  await second.goto("/");
  await click(second, "Customize Home");
  const toggle = (page: Page, name: string) =>
    page.getByRole("switch", { name, exact: true });
  for (const name of ["Blood donation", "Running & marathons"]) {
    await toggle(p, name).click();
    await expect(toggle(second, name)).toHaveAttribute("aria-checked", "false");
  }
  await toggle(second, "Focus button").click();
  await expect(toggle(p, "Focus button")).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await p.waitForTimeout(500);
  await second.close();
  await loseDatabase(p);
  await expect(p.getByText("Your journal is back")).toBeVisible();
  await click(p, "Customize Home");
  for (const name of ["Blood donation", "Running & marathons", "Focus button"])
    await expect(toggle(p, name)).toHaveAttribute("aria-checked", "false");
});
test("Home cards never overlap, in any order and at any size", async ({
  page: p,
}) => {
  await p.goto("/");
  await click(p, "Explore demo");
  for (const moves of [
    [],
    ["Move Workout totals up"],
    ["Move This week down", "Move This week down"],
  ]) {
    await click(p, "Customize Home");
    await p.locator("summary").filter({ hasText: "Arrange Home" }).click();
    for (const move of moves) {
      await expect(p.getByRole("button", { name: move })).toBeEnabled();
      await click(p, move);
    }
    await click(p, "Home");
    await expect(p.locator(".weekCard")).toBeVisible();
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [768, 1024],
      [1280, 720],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      const overlap = await p.locator(".dashboard > *").evaluateAll((all) => {
        const boxes = all
          .map((e) => e.getBoundingClientRect())
          .filter((b) => b.height);
        return boxes.some((a, i) =>
          boxes
            .slice(i + 1)
            .some(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2,
            ),
        );
      });
      expect(overlap, moves.join() + " at " + width).toBe(false);
    }
  }
});
test("resting at the screen edge keeps scrolling while dragging", async ({
  page: p,
}) => {
  await p.goto("/");
  await click(p, "Open my journal");
  await click(p, "Workout");
  await click(p, "Start empty workout");
  const names = ["Bench Press", "Squat", "Deadlift", "Leg Press"];
  for (const name of names)
    await p
      .getByLabel("Add exercise", { exact: true })
      .selectOption({ label: name + " · Weighted" });
  await expect(p.getByText("Saved", { exact: true })).toBeVisible();
  await p.evaluate(() => window.scrollTo(0, 0));
  const grip = p.getByRole("button", { name: "Drag Bench Press" });
  const box = (await grip.boundingBox())!;
  await p.mouse.move(box.x + 10, box.y + 10);
  await p.mouse.down();
  await p.mouse.move(box.x + 13, box.y + 12);
  await expect(p.locator(".dropHere")).toHaveCount(0);
  await p.mouse.move(box.x + 10, 740, { steps: 3 });
  // Nothing moves from here on, so only the held position scrolls the page.
  await expect(p.locator(".dropHere h3")).toHaveText("Leg Press");
  await p.mouse.up();
  await expect(p.locator(".exercisePair h3")).toHaveText([
    "Squat",
    "Deadlift",
    "Leg Press",
    "Bench Press",
  ]);
  const before = await p.evaluate(() => window.scrollY);
  await p.waitForTimeout(200);
  expect(await p.evaluate(() => window.scrollY)).toBe(before);
});
