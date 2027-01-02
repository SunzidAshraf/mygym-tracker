import { expect, test } from "@playwright/test";
test("Android UI with simulated bridge, calibration, comparison and backup", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const d = new Date();
    const today = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
    let mode = "stop";
    Object.assign(window, {
      androidBridge: {},
      Capacitor: {
        PluginHeaders: [
          {
            name: "Walking",
            methods: [
              "read",
              "compare",
              "track",
              "saveFile",
              "rest",
              "notices",
            ].map((name) => ({
              name,
              rtype: "promise",
            })),
          },
        ],
        nativePromise: async (
          _: string,
          k: string,
          o: { minutes: number; mode: string; content: string },
        ) => {
          if (k === "track") {
            mode = o.mode;
            sessionStorage.setItem("minutes", String(o.minutes));
          }
          if (k === "compare") return { steps: 950 };
          if (k === "saveFile")
            sessionStorage.setItem("export", atob(o.content));
          return {
            running: mode !== "stop",
            ready: true,
            supported: true,
            health: true,
            gps: mode === "gps",
            walkMetres: 100,
            remaining: 1800000,
            walks: {
              ["walk-" + d.getTime()]: {
                start: d.getTime(),
                steps: 1000,
                gpsSteps: 1000,
                metres: 750,
                seconds: 600,
              },
            },
            days: { [today]: { steps: 1000, metres: 230 } },
          };
        },
      },
    });
  });
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await p.setViewportSize({ width: 320, height: 700 });
  await p.goto("/");
  await click("Open my journal");
  await p.getByText("Tracking & distance").click();
  await expect(p.getByLabel("Tracking limit")).toHaveValue("60");
  await p.getByLabel("Tracking limit").selectOption("30");
  await click("Start step counter");
  await expect(p.getByText("Up to 30 min left")).toBeVisible();
  expect(await p.evaluate(() => sessionStorage.getItem("minutes"))).toBe("30");
  await click("Start GPS walk");
  await expect(p.getByText("GPS walk · 0.10 km")).toBeVisible();
  await click("End GPS walk");
  await click("Stop all tracking");
  await p.getByLabel("Daily goal", { exact: true }).fill("8000");
  await p.getByText("Calibrate step length").click();
  await p.getByLabel("Metres", { exact: true }).fill("150");
  await p.getByLabel("Steps counted").fill("200");
  await click("Use 75 cm");
  await click("Save preferences");
  await expect(p.getByText(/0.75 km estimated/).first()).toBeVisible();
  await click("Compare with Health Connect");
  await expect(p.getByText("Health Connect · 950 steps")).toBeVisible();
  await expect(p.locator(".stepTotal")).toContainText("1,000 / 8,000");
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await click("Progress");
  await expect(p.getByText(/History · 1,000 steps/)).toBeVisible();
  await p.getByText("Walks · 1").click();
  await expect(p.getByText("13:20 / km estimated")).toBeVisible();
  await click("Home");
  await click("Settings");
  await p.getByText("Automatic local backups").click();
  await expect(p.getByRole("button", { name: /Export 20/ })).toBeVisible();
  await p.route("https://api.github.com/**", (route) =>
    route.fulfill({
      json: [{ tag_name: "v4.0.0-beta.4", assets: [{ name: "Outlift.apk" }] }],
    }),
  );
  await p.getByText(/Android updates/).click();
  await click("Check for updates");
  await expect(p.getByText(/Update available/)).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click("Export JSON");
  await expect(p.getByText("Backup date saved.")).toBeVisible();
  const file = await p.evaluate(() =>
    JSON.parse(sessionStorage.getItem("export")!),
  );
  expect(Object.values(file.stepDays)).toEqual([{ steps: 1000, metres: 230 }]);
  expect(file.stepGoal).toBe(8000);
  await click("Show or hide sections");
  await p.getByRole("switch", { name: "Steps on Home" }).click();
  await click("Home");
  await expect(p.locator(".stepPanel")).toHaveCount(0);
});
