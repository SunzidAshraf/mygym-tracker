import { test, expect } from "@playwright/test";
test("older sessions stay reachable through batches and date search", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Explore demo");
  await page.locator(".stats").waitFor();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("mygym-demo");
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("library", "readwrite");
          const table = tx.objectStore("library");
          const read = table.get("journal");
          read.onsuccess = () => {
            const journal = read.result;
            const original = journal.history[0];
            journal.history = Array.from({ length: 80 }, (_, i) => {
              const started = new Date(2020, 0, i + 1, 12).getTime();
              return {
                ...original,
                started,
                ended: started + 60000,
                id: crypto.randomUUID(),
                name: "Session " + i,
              };
            });
            table.put(journal, "journal");
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await click("History");
  const rows = page.locator(".cards button.row");
  await expect(rows).toHaveCount(36);
  await page.getByText(/More workouts/).click();
  await expect(rows).toHaveCount(72);
  await page.getByLabel("Filter by date").fill("2020-01-01");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Session 0");
  await click("Clear date");
  await page.getByText(/More workouts/).click();
  await page.getByText(/More workouts/).click();
  await expect(rows).toHaveCount(80);
  await rows.last().click();
  await expect(
    page.getByText("Session 0", { exact: true }).first(),
  ).toBeVisible();
});
