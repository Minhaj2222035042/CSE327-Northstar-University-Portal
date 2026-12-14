import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.NORTHSTAR_BROWSER_ORIGIN;
if (!baseURL || !process.env.NORTHSTAR_BROWSER_FIXTURES) {
  throw new Error("Run npm.cmd run test:e2e after approving the isolated fixture reset.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  expect: { timeout: 8000 },
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
