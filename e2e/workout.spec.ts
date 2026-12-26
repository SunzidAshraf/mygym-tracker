import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function begin(p: Page) {
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await button(p, "Open my journal").click();
  await button(p, "Start workout").click();
  await button(p, "Start empty workout").click();
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Bench Press · Weighted" });
}
test("offline immediate close, finish, prefill and CSV", async ({
  context,
  page,
}) => {
  await begin(page);
  await context.setOffline(true);
  await page.getByLabel("kg 1").fill("40");
  await page.getByLabel("Reps 1").fill("12");
  await button(page, "Complete set 1").click();
  await expect(button(page, "Start")).toBeVisible();
  await page.getByLabel("Bench Press notes").fill("Elbows");
  await page.close();
  const p = await context.newPage();
  await p.goto("/");
  await expect(p.getByLabel("Bench Press notes")).toHaveValue("Elbows");
  await expect(button(p, "Complete set 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.screenshot({ path: "docs/workout.png", fullPage: true });
  await button(p, "Add set").click();
  await button(p, "Set 2 options").click();
  await button(p, "Increase by 2.5 kg").click();
  await expect(p.getByLabel("kg 2")).toHaveValue("42.5");
  await p.getByLabel("Set type").selectOption("Drop");
  await button(p, "Complete set 2").click();
  p.once("dialog", (d) => d.accept());
  await button(p, "Finish workout").click();
  await expect(p.getByText("SESSION SAVED")).toBeVisible();
  await button(p, "Done").click();
  await button(p, "Settings").click();
  const download = p.waitForEvent("download");
  await button(p, "Export finished sets CSV").click();
  expect((await download).suggestedFilename()).toMatch(/csv$/);
  await button(p, "Back").click();
  await button(p, "Start workout").click();
  await button(p, "Chest & Triceps").click();
  await expect(p.getByLabel("kg 2").first()).toHaveValue("42.5");
  await expect(button(p, "Complete set 1").first()).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(p.getByText("40 kg × 12")).toBeVisible();
  await button(p, "Complete set 1").first().click();
  await expect(button(p, "Complete set 1").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("remove, resume from library and discard only after confirmation", async ({
  page: p,
}) => {
  await begin(p);
  await p.getByLabel("Options for Bench Press").click();
  p.once("dialog", (d) => d.accept());
  await button(p, "Remove exercise").click();
  await expect(
    p.getByText("Add an exercise to log your first set."),
  ).toBeVisible();
  await button(p, "Back to Home").click();
  await button(p, "Resume workout").click();
  p.once("dialog", (d) => d.dismiss());
  await button(p, "Discard workout").click();
  await expect(button(p, "Discard workout")).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await button(p, "Discard workout").click();
  await expect(button(p, "Start workout")).toBeVisible();
  await p.reload();
  await expect(button(p, "Start workout")).toBeVisible();
});
test("manual timer survives reload, pause, time jump and reset", async ({
  page: p,
}) => {
  await p.clock.install();
  await begin(p);
  await button(p, "Start").click();
  await p.clock.fastForward(31000);
  await button(p, "Pause").click();
  const label = p.locator(".clock span").first();
  const paused = await label.textContent();
  await p.reload();
  await p.clock.fastForward(60000);
  await expect(label).toHaveText(paused!);
  await button(p, "Resume").click();
  await p.clock.fastForward(100000);
  await expect(label).toContainText("Rest over");
  await button(p, "Reset timer").click();
  await expect(label).toContainText("1:30");
});
test("superset and warm-up survive reload", async ({ page: p }) => {
  await begin(p);
  await button(p, "Set 1 options").click();
  await p.getByLabel("Set type").selectOption("Warm-up");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Running · Cardio" });
  await p.getByLabel("Minutes 1").fill("20");
  await p.getByLabel("km 1").fill("2.5");
  await p.getByLabel("Options for Running").click();
  await button(p, "Superset with previous").click();
  await p.reload();
  await expect(p.getByText("SUPERSET WITH PREVIOUS")).toBeVisible();
  await expect(button(p, "Set 1 options").first()).toHaveText("W");
  await expect(p.getByLabel("km 1")).toHaveValue("2.5");
  await p.getByLabel("Options for Running").click();
  await button(p, "Move up").click();
  await expect(p.getByRole("heading", { level: 3 }).first()).toHaveText(
    "Running",
  );
});
