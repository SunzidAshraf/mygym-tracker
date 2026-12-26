import { test, expect } from "@playwright/test";
test("bench totals, baseline, improvements and deletion on the actual screens", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Open my journal");
  for (const attempt of [1, 2]) {
    await click("Start workout");
    await click("Start empty workout");
    await p
      .getByLabel("Add exercise")
      .selectOption({ label: "Bench Press · Weighted" });
    for (const [i, [kg, reps]] of [
      [40, 12],
      [50, 10],
      [attempt === 1 ? 60 : 65, 8],
    ].entries()) {
      if (i && attempt === 1) await click("Add set");
      await p.getByLabel("kg " + (i + 1), { exact: true }).fill(String(kg));
      await p.getByLabel("Reps " + (i + 1), { exact: true }).fill(String(reps));
      await click("Complete set " + (i + 1));
    }
    p.once("dialog", (d) => d.accept());
    await click("Finish workout");
    await p.getByText("SESSION SAVED").waitFor();
    const totals = p.getByLabel("Training totals");
    await expect(totals).toContainText("Total reps30");
    await expect(totals).toContainText(attempt === 1 ? "1,460 kg" : "1,500 kg");
    if (attempt === 1) {
      await expect(totals).toContainText("76 kg");
      await expect(p.getByText("New PRs")).toHaveCount(0);
    } else await expect(p.getByText("New PRs")).toBeVisible();
    await click("Done");
  }
  await click("Progress");
  await click("PRs");
  await p
    .getByLabel("Record exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await expect(p.getByText("Heaviest · 65 kg").first()).toBeVisible();
  await click("History");
  await p
    .getByRole("button", { name: /Quick workout/ })
    .first()
    .click();
  p.once("dialog", (d) => d.accept());
  await click("Delete workout");
  await p.getByLabel("Filter by date").waitFor();
  await click("Progress");
  await click("PRs");
  await p
    .getByLabel("Record exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await expect(p.getByText("Heaviest · 60 kg")).toBeVisible();
  await expect(p.getByText(/No new records/)).toBeVisible();
});
test("14-day reminder opens backup settings and resets on confirmation", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.clock.setFixedTime(new Date("2026-05-01T10:00:00Z"));
  await p.goto("/");
  await click("Open my journal");
  await p.getByText("TOTAL WORKOUTS").waitFor();
  await p.clock.setFixedTime(new Date("2026-05-15T10:00:00Z"));
  await p.reload();
  await p.getByRole("button", { name: /Backup due/ }).click();
  p.once("dialog", (d) => d.accept());
  await click("Export JSON");
  await p.getByText("Backup date saved.").waitFor();
  await click("Back");
  await expect(p.getByText("Backup due")).toHaveCount(0);
});
