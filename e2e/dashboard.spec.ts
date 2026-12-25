import { test, expect } from "@playwright/test";
test("demo charts, personal isolation and navigation", async ({ page: p }) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.clock.setFixedTime(new Date("2026-12-17T11:00:00Z"));
  await p.goto("/");
  await click("Explore demo");
  await p.getByText("TOTAL WORKOUTS", { exact: true }).waitFor();
  const style = "main.withNav{position:relative}nav.bottom{position:absolute}";
  await p.screenshot({ path: "docs/home.png", fullPage: true, style });
  await click("Progress");
  await click("All time");
  await p.getByLabel("Group workouts").selectOption("Month");
  await p.getByLabel("Exercise trend").selectOption({ label: "Bench Press" });
  await expect(p.locator(".plot circle").first()).toBeVisible();
  await p.screenshot({ path: "docs/progress.png", fullPage: true, style });
  await p.setViewportSize({ width: 320, height: 640 });
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await click("Week");
  await click("Year");
  await click("PRs");
  await p.getByText("Personal records").waitFor();
  await click("Exit demo");
  await click("Open my journal");
  await expect(p.locator(".stats h2").first()).toHaveText("0");
  await click("Workout");
  await click("Library");
  await click("Progress");
  await expect(p.getByText("0 workouts")).toBeVisible();
  await click("Home");
  await click("Settings");
  await click("Back");
  await click("Schedule");
  await click("History");
  await expect(p.getByLabel("Filter by date")).toBeVisible();
});
test("optional weight logging, update, reload offline and delete", async ({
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
  await click("Progress");
  await click("Body weight");
  await p.getByLabel("Weight in kg").fill("61,5");
  await click("Save weight");
  await p.getByText("Entry saved.").waitFor();
  await p.getByLabel("Weight in kg").fill("62");
  p.once("dialog", (d) => d.accept());
  await click("Save weight");
  await expect(p.locator(".plotLabel")).toContainText("62 kg");
  await context.setOffline(true);
  await p.reload();
  await click("Progress");
  await click("Body weight");
  await expect(p.locator(".plotLabel")).toContainText("62 kg");
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: /Delete / }).click();
  await p.getByText("Entry deleted.").waitFor();
  await expect(p.locator(".plotLabel")).toHaveCount(0);
});
