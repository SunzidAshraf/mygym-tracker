import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
const notes = (p: Page) => p.getByLabel("Bench Press notes");
const status = (p: Page) => p.locator(".logger header small");
test.beforeEach(async ({ page: p }) => {
  await p.goto("/");
  await click(p, "Open my journal");
  await click(p, "Start workout");
  await click(p, "Start empty workout");
  await p
    .getByLabel("Add exercise")
    .selectOption({ label: "Bench Press · Weighted" });
  await p.getByLabel("kg 1").fill("40");
  await p.getByLabel("Reps 1").fill("12");
  await click(p, "Complete set 1");
  await notes(p).fill("persisted");
  await expect(status(p)).toHaveText("Saved");
});
test("malformed pending edit is isolated across reloads and downloadable", async ({
  page: p,
}) => {
  await p.evaluate(() => localStorage.setItem("mygym-pending-personal", "{"));
  await p.reload();
  await expect(notes(p)).toHaveValue("persisted");
  await notes(p).fill("still editable");
  await expect(status(p)).toHaveText("Saved");
  await p.reload();
  await expect(notes(p)).toHaveValue("still editable");
  const download = p.waitForEvent("download");
  await click(p, "Download pending edit");
  const stream = await (await download).createReadStream();
  let raw = "";
  for await (const chunk of stream) raw += chunk.toString();
  expect(raw).toBe("{");
  p.once("dialog", (d) => d.accept());
  await click(p, "Discard pending edit");
  await expect(p.getByRole("alert")).toHaveCount(0);
  await expect(notes(p)).toHaveValue("still editable");
});
test("a conflicting writer stays unsaved and cannot replace the current revision", async ({
  page: p,
  context,
}) => {
  const second = await context.newPage();
  await second.goto("/");
  await expect(notes(second)).toHaveValue("persisted");
  await notes(p).fill("winning revision");
  await expect(status(p)).toHaveText("Saved");
  await notes(second).fill("other edit");
  await expect(status(second)).toHaveText("Unsaved");
  await notes(second).fill("more edits");
  await expect(status(second)).toHaveText("Unsaved");
  await click(second, "Retry save");
  await expect(status(second)).toHaveText("Unsaved");
  second.once("dialog", (d) => d.accept());
  await click(second, "Reload saved workout");
  await expect(notes(second)).toHaveValue("winning revision");
});
test("retry saves latest typing after a transient write error", async ({
  page: p,
}) => {
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Simulated failure", "QuotaExceededError");
    };
  });
  await notes(p).fill("first change");
  await expect(status(p)).toHaveText("Unsaved");
  await notes(p).fill("latest change");
  await click(p, "Retry save");
  await expect(status(p)).toHaveText("Saved");
  await p.reload();
  await expect(notes(p)).toHaveValue("latest change");
});
test("an invalid weight unchecks the set even after reload", async ({
  page: p,
}) => {
  await p.getByLabel("kg 1").fill("-20");
  await expect(p.getByRole("alert")).toContainText("unchecked");
  await expect(p.getByLabel("Complete set 1")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await p.reload();
  await expect(p.getByLabel("Complete set 1")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(p.getByLabel("kg 1")).toHaveValue("40");
  p.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("without any completed work sets");
    await dialog.accept();
  });
  await click(p, "Finish workout");
  await expect(p.getByLabel("Training totals")).toContainText("0 kg");
  await click(p, "Progress");
  await expect(p.getByText("0 workouts")).toBeVisible();
});
