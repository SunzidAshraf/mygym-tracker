import { test, expect } from "@playwright/test";
test("journals, hidden features and private reminders offline", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.clock.setFixedTime(new Date(2026, 6, 10, 15, 0));
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await click("Open my journal");
  await click("More journals");
  await click("Running & marathons");
  await p.getByLabel("Run type").selectOption("Marathon");
  await click("Log run");
  await expect(p.getByLabel("Distance (km)")).toHaveValue("42.195");
  await p.getByLabel("Minutes").fill("240");
  await expect(p.getByText("Average pace · 5:41 /km")).toBeVisible();
  await click("Save activity");
  await expect(p.locator(".journalHero")).toContainText("5:41 /km");
  await p.screenshot({ path: "docs/runs.png" });
  await click("Home");
  await click("More journals");
  await click("Blood donation");
  const date = p.getByLabel("Donation date");
  await date.fill("2025-10-31");
  await click("Save donation");
  await expect(p.locator(".milestone")).toContainText("Four months reached");
  await date.fill("2026-06-01");
  await click("Save donation");
  await expect(p.locator(".milestone")).toContainText("Four-month reminder");
  await click("Home");
  await click("Settings");
  await p.getByText("Show & hide", { exact: true }).click();
  await p.getByLabel("Blood donation").selectOption("hide");
  await expect(p.getByLabel("Blood donation")).toHaveValue("hide");
  await p.reload();
  await click("More journals");
  await expect(p.getByText("Blood donation", { exact: true })).toHaveCount(0);
  await click("Close");
  await click("Settings");
  await p.getByText("Show & hide", { exact: true }).click();
  await p.getByLabel("Blood donation").selectOption("show");
  await expect(p.getByLabel("Blood donation")).toHaveValue("show");
  await click("Home");
  await click("More journals");
  await click("Blood donation");
  await expect(p.getByText("History · 2")).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Delete donation 2026-06-01");
  await expect(p.locator(".milestone")).toContainText("Four months reached");
});
test("focus edits the live draft, rest, navigation and recovery", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Open my journal");
  await click("Workout");
  await click("Start empty workout");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await click("Add set");
  await click("Focus");
  const view = p.getByRole("dialog", { name: "Focus mode" });
  await expect(view.locator("input:visible")).toHaveCount(2);
  await view.getByLabel("kg 1").fill("40");
  await view.getByLabel("Reps 1").fill("8");
  await expect(view.getByLabel("Complete set 1").locator("svg")).toBeVisible();
  await view.getByLabel("Complete set 1").click();
  await expect(view.getByRole("button", { name: "Pause" })).toBeVisible();
  await view.getByText("Saved", { exact: true }).waitFor();
  await p.screenshot({ path: "docs/focus.png" });
  await view.getByText("Next set").click();
  await expect(view.getByLabel("kg 2")).toHaveValue("40");
  await view.getByLabel("Set rest duration").click();
  await click("2:00");
  await expect(view.locator(".clock")).toContainText("2:00");
  await view.getByLabel("Reps 2").fill("7");
  await view.getByLabel("Exit focus").click();
  await expect(p.getByLabel("Reps 2")).toHaveCount(1);
  await expect(p.getByLabel("Reps 2")).toHaveValue("7");
  await p.reload();
  await expect(p.getByLabel("Reps 2")).toHaveValue("7");
  await click("Focus");
  await expect(view.getByLabel("Reps 2")).toBeVisible();
  await view.getByText("Review workout").click();
  await expect(p.locator("nav.bottom button")).toHaveCount(6);
});
