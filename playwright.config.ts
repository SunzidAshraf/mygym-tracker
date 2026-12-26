import { defineConfig } from "@playwright/test";
const browser = process.env.TEST_BROWSER;
export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName:
      browser === "webkit" || browser === "firefox" ? browser : "chromium",
    channel:
      browser === "edge"
        ? "msedge"
        : browser
          ? undefined
          : process.env.CI
            ? "chromium"
            : "chrome",
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
  },
});
