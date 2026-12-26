import { test, expect } from "@playwright/test";
test.use({ hasTouch: true, viewport: { width: 384, height: 780 } });
test("Android set menu, repeat, independent clocks and partial finish", async ({
  page: p,
}) => {
  const button = (name: string) => p.getByRole("button", { name, exact: true });
  const tap = (name: string) => button(name).tap();
  await p.clock.install();
  await p.goto("/");
  await tap("Open my journal");
  await tap("Workout");
  await tap("Start empty workout");
  for (const label of ["Lat Pulldown · Weighted", "Bench Press · Weighted"])
    await p.getByLabel("Add exercise").selectOption({ label });
  const first = p.locator(".block").first();
  await first.getByRole("button", { name: "Add set" }).tap();
  await first.getByLabel("kg 1").fill("40");
  await first.getByLabel("Reps 1").fill("8");
  await first.getByLabel("Complete set 1").tap();
  await expect(first.getByLabel("kg 2")).toHaveValue("40");
  await expect(first.getByLabel("Reps 2")).toHaveValue("8");
  await expect(first.getByLabel("Complete set 2")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await p.clock.fastForward(6104000);
  await expect(button("Workout timer")).toContainText("1:41:");
  await tap("Options for Lat Pulldown");
  for (const width of [384, 360, 320]) {
    await p.setViewportSize({ width, height: 740 });
    for (const name of ["Move down", "Remove exercise"]) {
      const box = (await button(name).boundingBox())!;
      expect(box.width).toBeGreaterThan(220);
      expect(box.height).toBeLessThan(65);
    }
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
  await tap("Move down");
  await expect(first.locator("h3")).toHaveText("Bench Press");
  await tap("Options for Lat Pulldown");
  await tap("Move up");
  await tap("Set rest duration");
  await tap("2:00");
  await tap("Start");
  const dialog = p.getByRole("dialog", { name: "Workout timer controls" });
  const action = async (name: string) => {
    await tap("Workout timer");
    await dialog.getByRole("button", { name, exact: true }).tap();
  };
  await action("Pause");
  const paused = await button("Workout timer").textContent();
  await p.getByText("Saved", { exact: true }).waitFor();
  await p.reload();
  await p.clock.fastForward(35000);
  await expect(button("Workout timer")).toHaveText(paused!);
  await expect(button("Set rest duration")).toContainText("1:");
  await action("Resume");
  await p.clock.fastForward(70000);
  await expect(button("Workout timer")).toContainText("1:42:");
  p.once("dialog", (d) => d.accept());
  await action("Reset");
  await expect(button("Workout timer")).toContainText("0:00");
  await expect(first.getByLabel("kg 1")).toHaveValue("40");
  await action("Start");
  await p.clock.fastForward(12000);
  await action("Pause");
  await p.clock.fastForward(60000);
  p.once("dialog", (d) => d.accept());
  await tap("Finish workout");
  await expect(p.getByLabel("Training totals")).toContainText("320 kg");
  await expect(p.locator("main > p").first()).toContainText(
    /0:1\d · 1 exercise/,
  );
});
