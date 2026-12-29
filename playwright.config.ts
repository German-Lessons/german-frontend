import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3011";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  use: {
    actionTimeout: 12000,
    baseURL,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3011",
    url: baseURL,
    timeout: 120000,
    reuseExistingServer: true,
  },
});
