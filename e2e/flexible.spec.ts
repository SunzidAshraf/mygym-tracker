import { test, expect } from "@playwright/test";
test("custom rest, exercise, schedule, persistent navigation and weight conversions", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Open my journal");
  await click("Settings");
  await p.getByLabel("Weight unit").selectOption("lb");
  await expect(p.getByLabel("Weight unit")).toHaveValue("lb");
  await click("Workout");
  await click("Start empty workout");
  await click("Set rest duration");
  await p.getByLabel("Custom seconds").fill("155");
  await click("Set duration");
  await expect(p.locator(".clock")).toContainText("2:35");
  await p.getByText("Saved", { exact: true }).waitFor();
  await p.reload();
  await expect(p.locator(".clock")).toContainText("2:35");
  await p.getByLabel("Add exercise").selectOption("custom");
  await p.getByLabel("Name", { exact: true }).fill("My row");
  await p.getByLabel("Muscle group").fill("Back");
  await click("Save exercise");
  await p.getByLabel("lb 1").fill("100");
  await p.getByLabel("Reps 1").fill("10");
  await click("Complete set 1");
  await p.getByText("Saved", { exact: true }).waitFor();
  await click("Schedule");
  await click("+ Create routine");
  await p.getByLabel("Name", { exact: true }).fill("Row day");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "My row · Weighted" });
  await click("Save routine");
  await click("Weekly template");
  await p.getByLabel("Monday").selectOption({ label: "Row day" });
  await p.getByText("Saved", { exact: true }).waitFor();
  await click("Workout");
  await expect(p.getByLabel("lb 1")).toHaveValue("100");
  p.once("dialog", (d) => d.accept());
  await click("Finish workout");
  await expect(p.getByLabel("Training totals")).toContainText("1,000 lb");
  await click("Home");
  await click("Settings");
  await p.getByLabel("Weight unit").selectOption("kg");
  await expect(p.getByLabel("Weight unit")).toHaveValue("kg");
  await click("Progress");
  await expect(p.getByLabel("Training totals")).toContainText("453.592 kg");
  await p.getByLabel("Trend metric").selectOption("reps");
  await expect(p.locator(".trend")).toContainText("10 reps");
  await expect(p.locator(".ring")).toBeVisible();
  await click("Workout");
  await click("Start empty workout");
  await expect(p.locator(".clock")).toContainText("2:35");
});
test("nutrition and hydration stay local, work offline and survive reload", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Open my journal");
  await context.setOffline(true);
  await click("Progress");
  await click("Body weight");
  await p.getByLabel("Weight in kg").fill("64");
  await click("Save weight");
  await p.getByText("Entry saved.").waitFor();
  await click("Nutrition");
  await p.getByLabel("Height (cm)").fill("160");
  await click("Save height");
  await expect(p.getByText("BMI 25", { exact: true })).toBeVisible();
  await p.getByLabel("Daily water goal").fill("2.5");
  await click("Save water goal");
  await expect(p.getByText("of 2.5 L")).toBeVisible();
  await click("+ 250 ml");
  await expect(p.getByText("0.25 L")).toBeVisible();
  await p.getByLabel("Food or meal").fill("Lunch");
  await p.getByLabel("Calories (kcal)").fill("450");
  await click("Log meal");
  await expect(p.locator(".waterRow").last()).toContainText("450 kcal");
  await p.reload();
  await click("Nutrition");
  await expect(p.locator(".waterRow").last()).toContainText("450 kcal");
  await expect(p.getByText("BMI 25", { exact: true })).toBeVisible();
  await p.screenshot({
    path: "docs/nutrition.png",
    fullPage: true,
    style:
      "main.withNav{position:relative}nav.bottom{position:absolute}.food [role=status]{display:none}",
  });
  await click("Undo last 250 ml");
  await expect(p.getByText("0 L", { exact: true })).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Remove Lunch");
  await expect(p.getByText("0 kcal", { exact: true })).toBeVisible();
  await p.setViewportSize({ width: 320, height: 650 });
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});
