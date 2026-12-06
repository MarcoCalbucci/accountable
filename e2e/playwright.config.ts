import { defineConfig } from "@playwright/test";
import { API_PORT, ENVIRONMENT, ROOT, WEB_PORT } from "./environment";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "../test-results/e2e",
  globalSetup: "./global-setup.ts",
  // One database, so one test at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --port ${API_PORT}`,
      url: `http://localhost:${API_PORT}/api/health`,
      cwd: ROOT,
      env: ENVIRONMENT,
      reuseExistingServer: false,
    },
    {
      command: `npm run dev --workspace frontend -- --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      cwd: ROOT,
      env: ENVIRONMENT,
      reuseExistingServer: false,
    },
  ],
});
