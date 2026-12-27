import { test, expect } from "@playwright/test";
test("widget switches update Home, workout tools and navigation across reloads", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const switches = page.getByRole("switch");
  const nav = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("button");
  await page.goto("/");
  await click("Open my journal");
  await click("Customize Home");
  await expect(switches).toHaveCount(17);
  await expect(page.locator(".featureSettings select")).toHaveCount(0);
  const toggle = (name: string) =>
    page.getByRole("switch", { name, exact: true }).click();
  await toggle("Sports & activities");
  await expect(
    page.getByRole("switch", { name: "Sports & activities" }),
  ).not.toBeChecked();
  await page.mouse.move(1, 1);
  await page.screenshot({ path: "docs/widgets.png", animations: "disabled" });
  await page
    .locator('.featureSettings [aria-checked="true"]')
    .evaluateAll((nodes) =>
      nodes.forEach((node) => (node as HTMLButtonElement).click()),
    );
  await expect(nav).toHaveCount(2);
  await click("Home");
  await expect(page.locator(".dashboard > *")).toHaveCount(1);
  await page.reload();
  await expect(nav).toHaveCount(2);
  await expect(page.locator(".dashboard > *")).toHaveCount(1);
  await click("Workout");
  await expect(page.locator(".workoutTools")).toHaveCount(0);
  await click("Home");
  await click("Settings");
  await click("Show or hide sections");
  await switches.evaluateAll((nodes) =>
    nodes.forEach((node) => (node as HTMLButtonElement).click()),
  );
  await expect(nav).toHaveCount(6);
  await click("Home");
  await expect(page.locator(".journalWidgets .row")).toHaveCount(3);
  await expect(page.locator(".stats")).toBeVisible();
  await expect(page.locator(".week")).toBeVisible();
  await expect(page.locator(".latest")).toBeVisible();
  await expect(
    page.locator(".latest + .journalWidgets:last-child"),
  ).toBeVisible();
  await click("Customize Home");
  await toggle("Latest PRs");
  await click("Home");
  await expect(page.locator(".latest")).toHaveCount(0);
  await expect(page.locator(".journalWidgets:last-child")).toBeVisible();
  await click("Workout");
  await expect(page.locator(".workoutTools")).toBeVisible();
});
