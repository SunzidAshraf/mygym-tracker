import { test, expect } from "@playwright/test";
test.use({ timezoneId: "Asia/Dhaka" });
test("schedule, override, move and start today", async ({ page: p }) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.clock.setFixedTime(new Date("2026-12-21T05:00:00Z"));
  await p.goto("/");
  await click("Open my journal");
  await click("Schedule");
  await click("Weekly template");
  await p.getByLabel("Monday").selectOption({ label: "Legs" });
  await p.getByText("Saved").waitFor();
  await click("Calendar");
  await p.getByRole("button", { name: /Mon 21 Legs/ }).click();
  await p.getByLabel("Move to").fill("2026-12-22");
  await click("Move workout");
  await expect(p.getByRole("button", { name: /Tue 22 Legs/ })).toBeVisible();
  await p.getByLabel("Only on").selectOption({ label: "Shoulders" });
  await expect(
    p.getByRole("button", { name: /Mon 21 Shoulders/ }),
  ).toBeVisible();
  await p.reload();
  await click("Schedule");
  await expect(
    p.getByRole("button", { name: /Mon 21 Shoulders/ }),
  ).toBeVisible();
  await p.screenshot({ path: "docs/schedule.png", fullPage: true });
  await click("Next week");
  await expect(p.getByRole("button", { name: /Mon 28 Legs/ })).toBeVisible();
  await click("Back");
  await click("Start today’s routine");
  await expect(p.getByText("Overhead Press", { exact: true })).toBeVisible();
});
test("filter history, edit a set, compare and cancel then confirm deletion", async ({
  page: p,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await click("Open my journal");
  for (const kg of ["40", "50"]) {
    await click("Start workout");
    await click("Start empty workout");
    await p
      .getByLabel("Add exercise")
      .selectOption({ label: "Bench Press · Weighted" });
    await p.getByLabel("kg 1").fill(kg);
    await p.getByLabel("Reps 1").fill("10");
    await click("Complete set 1");
    p.once("dialog", (d) => d.accept());
    await click("Finish workout");
    await click("Done");
  }
  await click("History");
  await p.getByLabel("Filter by date").fill("2020-01-01");
  await expect(p.getByText("No sessions on this date.")).toBeVisible();
  await click("Clear date");
  await p
    .getByRole("button", { name: /Quick workout/ })
    .first()
    .click();
  await click("Edit workout");
  await p.getByLabel("kg 1").fill("52.5");
  await p.getByLabel("Workout name").fill("Second workout");
  await click("Save changes");
  await click("Compare with previous session");
  await expect(p.getByText("40 kg × 10")).toBeVisible();
  await expect(p.getByText("52.5 kg × 10")).toBeVisible();
  await p.screenshot({
    path: "docs/history.png",
    fullPage: true,
    style: "main.withNav{position:relative}nav.bottom{position:absolute}",
  });
  p.once("dialog", (d) => d.dismiss());
  await click("Delete workout");
  await expect(p.getByText("Second workout")).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Delete workout");
  await expect(p.getByLabel("Filter by date")).toBeVisible();
  await p.reload();
  await click("History");
  await expect(p.getByRole("button", { name: /Quick workout/ })).toHaveCount(1);
  await expect(p.getByText("Second workout")).toHaveCount(0);
});
