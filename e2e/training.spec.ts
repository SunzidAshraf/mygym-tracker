import { test, expect } from "@playwright/test";
test("offline routine targets, automatic rest, persistent undo and manual mode", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await click("Open my journal");
  await click("Library");
  await click("New routine");
  await p.getByLabel("Name", { exact: true }).fill("Test press");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await click("Target for Bench Press");
  await p.getByLabel("Bench Press sets").fill("2");
  await p.getByLabel("kg", { exact: true }).fill("40");
  await p.getByLabel("Reps", { exact: true }).fill("8");
  await click("Save routine");
  await p.locator("button").filter({ hasText: "Test press" }).waitFor();
  await click("Workout");
  await click("Test press");
  await expect(p.getByLabel("kg 2")).toHaveValue("40");
  await expect(p.getByLabel("Reps 1")).toHaveValue("8");
  await click("Complete set 1");
  await expect(
    p.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await click("Set 1 options");
  p.once("dialog", (d) => d.accept());
  await click("Remove set");
  await p.getByText("Saved", { exact: true }).waitFor();
  await p.reload();
  await click("Undo remove set 1");
  await expect(p.getByLabel("Complete set 1")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.getByLabel("Options for Bench Press").click();
  p.once("dialog", (d) => d.accept());
  await click("Remove exercise");
  await click("Undo remove Bench Press");
  await expect(p.getByLabel("kg 2")).toHaveValue("40");
  await click("Reset timer");
  await p.getByText("Workout options", { exact: true }).click();
  const auto = p.getByLabel("Auto-start rest after each set");
  await auto.click();
  await expect(auto).not.toBeChecked();
  await click("Complete set 2");
  await expect(
    p.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Finish workout");
  await expect(p.getByLabel("Training totals")).toContainText("640 kg");
});
test("custom plates, countdown signals and screen lock lifecycle", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const calls = { locks: 0, releases: 0, buzz: 0, sound: 0 };
    Object.assign(window, { calls });
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          calls.locks++;
          return {
            addEventListener() {},
            release: async () => {
              calls.releases++;
            },
          };
        },
      },
    });
    Object.defineProperty(navigator, "vibrate", {
      value: () => {
        calls.buzz++;
        return true;
      },
    });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      calls.sound++;
      return start.apply(this, args);
    };
  });
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const calls = () => p.evaluate(() => (window as any).calls);
  await p.goto("/");
  await click("Open my journal");
  await click("Workout");
  await p.getByText("Plate calculator", { exact: true }).click();
  await p.getByLabel("Total (kg)").fill("100");
  await expect(p.locator(".plateResult")).toContainText(
    "1 × 25 kg + 1 × 15 kg",
  );
  await click("25");
  await expect(p.locator(".plateResult")).toContainText("2 × 20 kg");
  await p.getByLabel("Total (kg)").fill("101");
  await expect(p.locator(".plateResult")).toContainText("No exact match");
  await click("Start empty workout");
  await p.getByText("Workout options", { exact: true }).click();
  for (const label of [
    "Timer sound",
    "Timer vibration",
    "Keep workout screen awake",
  ]) {
    const toggle = p.getByLabel(label);
    await toggle.click();
    await expect(toggle).toBeChecked();
  }
  await expect(p.getByText("Screen awake", { exact: true })).toBeVisible();
  await click("Set rest duration");
  await p.getByLabel("Custom seconds").fill("1");
  await click("Set duration");
  await click("Start");
  await expect(p.locator(".clock")).toContainText("Rest over");
  await expect
    .poll(calls)
    .toMatchObject({ locks: 1, releases: 0, buzz: 1, sound: 1 });
  await click("Home");
  await expect.poll(calls).toMatchObject({ releases: 1 });
});
