import { test, expect, type Page } from "@playwright/test";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
test("favorite, equipment search, automatic exercise rest, swap undo, notes and session reuse offline", async ({
  page: p,
  context,
}) => {
  const click = (name: string) => btn(p, name).click();
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Open my journal");
  await context.setOffline(true);
  await click("Library");
  await click("Exercises");
  await p
    .locator(".libraryRows button")
    .filter({ hasText: "Bench Press" })
    .click();
  await p.getByLabel("Equipment").fill("Test rack");
  await p.getByRole("button", { name: /Favorite/ }).click();
  await p.getByLabel(/Rest after/).fill("152");
  await click("Save exercise");
  await expect(p.locator(".libraryRows button").first()).toContainText(
    "★ Bench Press",
  );
  await click("Workout");
  await click("Start empty workout");
  await p.locator(".searchExercises summary").click();
  await p.getByLabel("Find exercise").fill("Test rack");
  const add = p.getByLabel("Add exercise", { exact: true });
  await expect(add.locator("option")).toHaveCount(3);
  await add.selectOption({ label: "★ Bench Press · Weighted" });
  await p.getByLabel("kg 1").fill("50");
  await p.getByLabel("Reps 1").fill("8");
  await click("Complete set 1");
  await expect(p.getByText("Custom rest")).toBeVisible();
  await click("Options for Bench Press");
  await click("Replace exercise");
  p.once("dialog", (d) => d.accept());
  await p.getByLabel("Replace Bench Press").selectOption({ index: 1 });
  await expect(p.getByText("Saved", { exact: true })).toBeVisible();
  await p.reload();
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: /Undo replacement/ }).click();
  await expect(p.getByLabel("kg 1")).toHaveValue("50");
  await p.locator("summary").filter({ hasText: "Workout notes" }).click();
  await p.getByLabel("Workout notes").fill("Steady tempo");
  p.once("dialog", (d) => d.accept());
  await click("Finish workout");
  await click("Done");
  await click("History");
  await p.getByRole("button", { name: /Quick workout/ }).click();
  await expect(p.getByText("Steady tempo")).toBeVisible();
  p.once("dialog", (d) => d.accept("Repeat routine"));
  await click("Save as routine");
  await expect(p.getByText("Saved Repeat routine to Library.")).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Delete workout");
  await p.locator("summary").filter({ hasText: "Recycle bin" }).click();
  await click("Restore");
  await expect(
    p.locator("summary").filter({ hasText: "Recycle bin" }),
  ).toContainText("0");
  await p.getByRole("button", { name: /Quick workout/ }).click();
  await click("Repeat workout");
  await expect(p.getByLabel("kg 1")).toHaveValue("50");
  await expect(btn(p, "Complete set 1")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
test("Home order, chart drilldown and report download", async ({ page: p }) => {
  const click = (name: string) => btn(p, name).click();
  await p.goto("/");
  await click("Explore demo");
  await click("Customize Home");
  await p.locator("summary").filter({ hasText: "Arrange Home" }).click();
  await click("Move My journals up");
  await expect(btn(p, "Move My journals down")).toBeEnabled();
  await click("Home");
  await expect(p.locator(".journalWidgets + .latest")).toBeVisible();
  await p.reload();
  await expect(p.locator(".journalWidgets + .latest")).toBeVisible();
  await click("Progress");
  await click("All time");
  await click("Activity heatmap");
  await expect(p.locator(".heatGrid button").first()).toBeAttached();
  await click("Exercise analytics");
  await expect(p.getByLabel("Analyze exercise")).toBeVisible();
  await click("Monthly reports");
  const previous = new Date();
  previous.setDate(1);
  previous.setMonth(previous.getMonth() - 1);
  await p
    .getByLabel("Report month")
    .selectOption(
      previous.getFullYear() +
        "-" +
        String(previous.getMonth() + 1).padStart(2, "0"),
    );
  await p.getByLabel("Include exercise and muscle names").check();
  await expect(p.locator(".insightBody .reportCard")).toContainText(
    "Top muscle",
  );
  const download = p.waitForEvent("download");
  await click("Download image");
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await p.emulateMedia({ media: "print" });
  await expect(p.locator(".onlyReport")).toBeVisible();
  await expect(p.locator("nav.bottom")).toBeHidden();
});
test("drag reorders dashboard cards and exercises with persistent positions", async ({
  page: p,
}) => {
  const click = (name: string) => btn(p, name).click();
  await p.goto("/");
  await click("Open my journal");
  await click("Customize Home");
  await p.locator("summary").filter({ hasText: "Arrange Home" }).click();
  await btn(p, "Drag This week").dragTo(btn(p, "Drag Workout totals"));
  await expect(btn(p, "Move Workout totals up")).toBeDisabled();
  await click("Home");
  await expect(p.locator(".stats + .weekCard")).toBeVisible();
  await click("Workout");
  await click("Start empty workout");
  for (const exercise of ["Bench Press", "Dumbbell Curl"])
    await p
      .getByLabel("Add exercise", { exact: true })
      .selectOption({ label: exercise + " · Weighted" });
  await btn(p, "Drag Bench Press").dragTo(btn(p, "Drag Dumbbell Curl"));
  await expect(p.locator(".exercisePair h3").first()).toHaveText(
    "Dumbbell Curl",
  );
  const loads = p.getByLabel("kg 1", { exact: true });
  await loads.first().fill("12");
  await loads.last().fill("65");
  await expect(p.getByText("Saved", { exact: true })).toBeVisible();
  await p.reload();
  await expect(loads.first()).toHaveValue("12");
  await expect(loads.last()).toHaveValue("65");
  await expect(p.locator(".exercisePair h3").first()).toHaveText(
    "Dumbbell Curl",
  );
});
