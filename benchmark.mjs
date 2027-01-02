// Run after npm run build. Uses only a fresh, temporary Chrome profile and cloned demo sessions.
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4189, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  await page.goto("http://127.0.0.1:4189");
  await page.getByRole("button", { name: "Explore demo" }).click();
  await page.locator(".stats").waitFor();
  await page.evaluate(
    () =>
      new Promise((ok, fail) => {
        const open = indexedDB.open("mygym-demo");
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("library", "readwrite");
          const table = tx.objectStore("library");
          const read = table.get("journal");
          read.onsuccess = () => {
            const j = read.result;
            const seed = j.history;
            j.history = Array.from({ length: 1000 }, (_, i) => {
              const s = structuredClone(seed[i % seed.length]);
              s.id = crypto.randomUUID();
              s.name = "Test " + i;
              s.started = Date.now() - (i + 1) * 86400000;
              s.ended = s.started + 2700000;
              return s;
            });
            table.put(j, "journal");
          };
          tx.oncomplete = () => {
            db.close();
            ok();
          };
          tx.onabort = () => fail(tx.error);
        };
      }),
  );
  await page.reload();
  await page
    .locator(".stats h2")
    .filter({ hasText: /1,?000/ })
    .first()
    .waitFor();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  console.log(
    await page.evaluate(async () => {
      const wait = () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
      const samples = {};
      async function measure(label, fn, check) {
        const start = performance.now();
        fn();
        await wait();
        if (!document.body.textContent.includes(check))
          throw Error(label + " missing " + check);
        (samples[label] ??= []).push(performance.now() - start);
      }
      const click = (name) =>
        [...document.querySelectorAll("button")]
          .find((b) => b.textContent.trim() === name)
          .click();
      for (let i = 0; i < 5; i++) {
        await measure("History", () => click("History"), "Test 0");
        await measure("Progress", () => click("Progress"), "workouts");
        await measure("All time", () => click("All time"), "1000 workouts");
        await measure("Trend change", () => click("Est. 1RM"), "Single reps");
        await measure("PRs", () => click("PRs"), "Personal records");
        await measure("Weight", () => click("Body weight"), "Weight log");
        await measure("Home", () => click("Home"), "TOTAL WORKOUTS");
      }
      return Object.fromEntries(
        Object.entries(samples).map(([k, v]) => [
          k,
          Math.round(v.sort((a, b) => a - b)[2]),
        ]),
      );
    }),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
