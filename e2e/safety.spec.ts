import { test, expect } from "@playwright/test";
test("cancel restore, reject broken input, preserve edited order", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Explore demo");
  await click("Library");
  await click("Settings");
  page.once("dialog", (d) => d.accept());
  const download = page.waitForEvent("download");
  await click("Export JSON");
  const path = await (await download).path();
  await page.getByText("Backup date saved.").waitFor();
  await click("Back");
  await page
    .getByRole("button", { name: /Shoulders/ })
    .first()
    .click();
  await page.getByLabel("Name").fill("Upper");
  await page.getByLabel("Move down").first().click();
  await page.getByLabel("Remove").last().click();
  await click("Save routine");
  await page.getByRole("button", { name: /Upper/ }).first().waitFor();
  await click("Settings");
  const file = page.locator("input[type=file]");
  await file.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.getByText(/Invalid or unsupported/).waitFor();
  page.once("dialog", (d) => d.dismiss());
  await file.setInputFiles(path);
  await click("Back");
  await expect(page.getByRole("button", { name: /Upper/ })).toContainText(
    "2 exercises · Lateral Raise, Overhead Press",
  );
});
