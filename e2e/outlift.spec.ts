import { test, expect } from "@playwright/test";
test("Outlift branding, dumbbell and hydration follow the accent", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await expect(p).toHaveTitle("Outlift");
  const mark = p.locator(".outlift:visible svg path");
  await expect(mark).toHaveCSS("fill", "rgb(185, 255, 57)");
  await click("Explore demo");
  await click("Settings");
  await p.getByRole("button", { name: /^Appearance/ }).click();
  await click("Rose accent");
  await expect(p.getByRole("button", { name: "Rose accent" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Home");
  await expect(p.locator(".outlift:visible")).toHaveText("Outlift");
  const rose = "rgb(255, 150, 171)";
  await expect(mark).toHaveCSS("fill", rose);
  await expect(p.locator(".today .bell text").first()).toHaveCSS("fill", rose);
  await p.screenshot({ path: "docs/outlift.png" });
  await click("Nutrition");
  await expect(p.locator(".hydration strong")).toHaveCSS("color", rose);
  await expect(p.locator("nav.bottom button")).toHaveCount(6);
  await click("Home");
  await click("Settings");
  await p.getByRole("button", { name: /^Appearance/ }).click();
  await click("Light");
  await click("Blue accent");
  await expect(p.getByRole("button", { name: "Blue accent" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Home");
  await expect(mark).toHaveCSS("fill", "rgb(36, 78, 178)");
});
test("offline activities, marathon distance, custom sports and history", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.clock.setFixedTime(new Date(2026, 6, 14, 17, 0));
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Open my journal");
  await context.setOffline(true);
  await click("More journals");
  await click("Sports & activities");
  await click("Log activity");
  const sport = p.getByLabel("Activity type");
  await sport.selectOption("Football");
  await expect(p.getByLabel("Distance (km)")).toHaveValue("");
  await p.getByLabel("Minutes").fill("75");
  await p.getByLabel("Notes").fill("Friendly match");
  await p.screenshot({ path: "docs/activity.png" });
  await click("Save activity");
  await p.getByText("Football saved to History.").waitFor();
  await click("Log activity");
  await sport.selectOption("");
  await p.getByLabel("Activity name").fill("Paddleboarding");
  await p.getByLabel("Minutes").fill("32");
  await p.getByLabel("Distance (km)").fill("1.8");
  await click("Save activity");
  await p.getByText("Paddleboarding saved to History.").waitFor();
  await p.reload();
  await click("History");
  await p.getByRole("button", { name: /Football/ }).click();
  await expect(p.getByLabel("Training totals")).toContainText("75 min");
  await expect(p.getByText("Friendly match")).toBeVisible();
  await click("Edit activity");
  await p.getByLabel("Minutes").fill("80");
  await click("Save changes");
  await expect(p.getByLabel("Training totals")).toContainText("80 min");
  await click("Progress");
  await expect(p.getByLabel("Training totals")).toContainText("112 min");
  await expect(p.getByLabel("Training totals")).toContainText("1.8 km");
  await p.getByLabel("Activity trend").selectOption("Football");
  await expect(p.locator(".plotLabel")).toContainText("80 min");
  await click("Workout");
  await click("Start empty workout");
  await expect(p.getByRole("button", { name: "Log activity" })).toHaveCount(0);
  await click("Home");
  await click("More journals");
  await click("Running & marathons");
  await click("Log run");
  await sport.selectOption("Marathon");
  await expect(p.getByLabel("Distance (km)")).toHaveValue("42.195");
  await sport.selectOption("Running");
  await p.getByLabel("Minutes").fill("18");
  await click("Save activity");
  await expect(p.getByText("Running saved to History.")).toBeVisible();
  await click("Workout");
  await expect(p.getByText("Quick workout", { exact: true })).toBeVisible();
});
