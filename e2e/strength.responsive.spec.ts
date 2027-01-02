import { test, expect } from "@playwright/test";
test("strength calculator stays separate, settings persist and cards fit phones", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.setViewportSize({ width: 320, height: 700 });
  await p.goto("/");
  await click("Open my journal");
  await click("Progress");
  await click("PRs");
  await click("Strength Levels");
  await expect(p.getByText(/Add a Body weight entry/)).toBeVisible();
  await click("Calculator");
  await p.getByLabel("Total load (kg)").fill("100");
  await p.getByLabel("Reps (1–12)").fill("8");
  await p.getByLabel("Body weight (kg)").fill("70");
  await p.getByLabel("Compare at (kg)").fill("75");
  await expect(p.locator(".rating strong")).toHaveText([
    "Advanced",
    "Intermediate",
  ]);
  await expect(p.getByText("Epley · 126.67 kg")).toBeVisible();
  await expect(p.getByText("Brzycki · 124.14 kg")).toBeVisible();
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await click("My Records");
  await expect(p.getByText(/establish your first baseline/)).toBeVisible();
  await click("Home");
  await click("Customize Home");
  for (const name of ["Strength Levels on Home", "1RM Calculator"])
    await p.getByRole("switch", { name, exact: true }).click();
  // A switch stays disabled while the IndexedDB transaction commits.
  const calculator = p.getByRole("switch", { name: "1RM Calculator" });
  await expect(calculator).not.toBeChecked();
  await expect(calculator).toBeEnabled();
  await click("Home");
  await p.reload();
  await expect(
    p.getByRole("heading", { name: "Strength Levels" }),
  ).toBeVisible();
  await click("Progress");
  await click("PRs");
  await expect(
    p.getByRole("button", { name: "Calculator", exact: true }),
  ).toHaveCount(0);
});
test("demo shows chart and remembers a changed source", async ({ page: p }) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Explore demo");
  await click("Progress");
  await click("PRs");
  await click("Strength Levels");
  await p
    .getByText(/Session bests/)
    .first()
    .click();
  await expect(p.locator(".strength .plot circle").first()).toBeVisible();
  await p.getByText("Choose barbell exercises").click();
  await p
    .getByRole("combobox", { name: "Bench Press", exact: true })
    .selectOption("");
  await expect(p.getByText(/Choose a matching/)).toBeVisible();
  await click("Home");
  await click("Progress");
  await click("PRs");
  await click("Strength Levels");
  await expect(p.getByText(/Choose a matching/)).toBeVisible();
});
