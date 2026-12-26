import { test, expect } from "@playwright/test";
test("offline library, backup and separate demo", async ({ page, context }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await page.screenshot({ path: "docs/welcome.png", fullPage: true });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Open my journal");
  await click("Library");
  await page.getByText("Back & Biceps").waitFor();
  await page.screenshot({ path: "docs/library.png", fullPage: true });
  await click("Exercises");
  await click("New exercise");
  await page.getByLabel("Name").fill("Test movement");
  await page.getByLabel("Muscle group").fill("Core");
  await click("Save exercise");
  await page.getByText("Test movement").click();
  await click("Archive exercise");
  await click("Archived");
  await page.getByText("Test movement").click();
  await click("Unarchive exercise");
  await click("Archived");
  await page.getByText("Test movement").waitFor();
  await click("Routines");
  await click("New routine");
  await page.getByLabel("Name").fill("Test A");
  await page
    .getByLabel("Add exercise")
    .selectOption({ label: "Test movement · Weighted" });
  await click("Save routine");
  await page.getByText("Test A").waitFor();
  await context.setOffline(true);
  await page.reload();
  await click("Library");
  await page.getByText("Test A").waitFor();
  await click("Settings");
  page.once("dialog", (dialog) => dialog.accept());
  const download = page.waitForEvent("download");
  await click("Export JSON");
  const path = await (await download).path();
  await page.getByText("Backup date saved.").waitFor();
  await click("Back");
  await page.getByText("Test A").click();
  await click("Archive routine");
  await click("Settings");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("input[type=file]").setInputFiles(path);
  await page.getByText("Journal restored.").waitFor();
  await click("Back");
  await page.getByText("Test A").waitFor();
  await click("Settings");
  await click("Switch mode");
  await click("Explore demo");
  await click("Library");
  await page.getByText("Demo · Full Body").waitFor();
  await expect(page.getByText("Test A")).toHaveCount(0);
});
