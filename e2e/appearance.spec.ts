import { expect, test } from "@playwright/test";
test("display modes, all accents, private offline wallpaper and removal", async ({
  page: p,
  context,
}) => {
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const appearance = () =>
    p.getByRole("button", { name: /^Appearance/ }).click();
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Open my journal");
  await click("Settings");
  await appearance();
  const html = p.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await click("Light");
  await expect(html).toHaveAttribute("data-theme", "light");
  const swatches = p.locator(".swatches button");
  await expect(swatches).toHaveCount(18);
  const shades = new Set();
  for (const swatch of await swatches.all()) {
    await swatch.click();
    await expect(swatch).toHaveAttribute("aria-pressed", "true");
    shades.add(
      await html.evaluate((e) =>
        getComputedStyle(e).getPropertyValue("--accent"),
      ),
    );
  }
  expect(shades.size).toBe(18);
  await click("Blue accent");
  await click("System");
  await p.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveAttribute("data-theme", "dark");
  await p.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
  await context.setOffline(true);
  const upload = p.getByLabel("Wallpaper photo");
  await upload.setInputFiles("public/icon-512.png");
  const bg = p.locator(".wallpaper");
  await expect(bg).toHaveCSS("opacity", "0.15");
  await p.getByRole("slider").press("End");
  await expect(bg).toHaveCSS("opacity", "0.25");
  await upload.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("incorrect"),
  });
  await expect(p.getByRole("alert")).toContainText("Could not update");
  await expect(bg).toHaveCSS("opacity", "0.25");
  await p.reload();
  await expect(bg).toHaveCSS("opacity", "0.25");
  await expect(html).toHaveAttribute("data-theme", "light");
  await click("Settings");
  await appearance();
  await expect(p.getByRole("button", { name: "Blue accent" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.screenshot({ path: "docs/appearance.png" });
  await p.setViewportSize({ width: 320, height: 640 });
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await click("Switch mode");
  await click("Explore demo");
  await p.getByText("TOTAL WORKOUTS", { exact: true }).waitFor();
  await expect(bg).toHaveCount(0);
  await click("Exit demo");
  await click("Open my journal");
  await click("Settings");
  await appearance();
  await click("Remove wallpaper");
  await expect(bg).toHaveCount(0);
  await click("Dark");
  await expect(html).toHaveAttribute("data-theme", "dark");
});
test("progress supports touch, keyboard and compact muscle counts", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.getByRole("button", { name: "Explore demo" }).click();
  await p.getByRole("button", { name: "Progress", exact: true }).click();
  await p.getByRole("button", { name: "All time" }).click();
  const plot = p.locator(".trend .plot");
  await plot.click({ position: { x: 2, y: 30 } });
  await expect(plot).toHaveAttribute("aria-valuenow", "1");
  await plot.press("ArrowRight");
  await expect(plot).toHaveAttribute("aria-valuenow", "2");
  await plot.press("End");
  await expect(p.locator(".trend .plotLabel")).toContainText("Latest");
  await expect(p.locator(".legend").first()).toContainText(/\d+\s*·\s*\d+%/);
  await p.getByRole("button", { name: "PRs", exact: true }).click();
  await expect(p.getByLabel("Record breakdown")).toBeVisible();
});
