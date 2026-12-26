import { test, expect } from "@playwright/test";
test("offline settings, restore preview and custom weight buttons", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Open my journal");
  await click("Settings");
  await expect(p.getByText("Offline access ready")).toBeVisible();
  await context.setOffline(true);
  const step = p.getByLabel("Weight increment");
  await step.selectOption("1.25");
  await expect(step).toHaveValue("1.25");
  const download = p.waitForEvent("download");
  p.once("dialog", (d) => d.accept());
  await click("Export JSON");
  const path = await (await download).path();
  await p.getByText("Backup date saved.").waitFor();
  await step.selectOption("5");
  await expect(step).toHaveValue("5");
  let prompt = "";
  p.once("dialog", (d) => {
    prompt = d.message();
    return d.accept();
  });
  await p.locator("input[type=file]").setInputFiles(path);
  await p.getByText("Journal restored.").waitFor();
  expect(prompt).toMatch(
    /Current journal[\s\S]*Increment: 5 kg[\s\S]*Backup file[\s\S]*Increment: 1.25 kg/,
  );
  await p.reload();
  await click("Settings");
  const previous = p.waitForEvent("download");
  await click("Download previous journal");
  const recovery = await (await previous).path();
  p.once("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles(recovery);
  await expect(step).toHaveValue("5");
  p.once("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles(path);
  await expect(step).toHaveValue("1.25");
  await click("Back");
  await click("Start workout");
  await click("Start empty workout");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await p.getByLabel("kg 1").fill("40");
  await p.getByLabel("Reps 1").fill("8");
  await click("Set 1 options");
  await click("Increase by 1.25 kg");
  await expect(p.getByLabel("kg 1")).toHaveValue("41.25");
  await click("Complete set 1");
  await expect(p.getByRole("progressbar")).toHaveAttribute("value", "1");
  await p.getByLabel("Set type").selectOption("Warm-up");
  await expect(p.getByRole("progressbar")).toHaveCount(0);
});
