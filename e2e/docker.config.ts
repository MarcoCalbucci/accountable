import { defineConfig } from "@playwright/test";

/** Checks the app already running in Docker: npm run test:docker, after docker compose up -d --build. */
export default defineConfig({
  testDir: ".",
  testMatch: "docker.smoke.ts",
  outputDir: "../test-results/docker",
  reporter: "list",
  use: {
    baseURL: `http://localhost:${process.env.ACCOUNTABLE_PORT ?? 80}`,
    channel: "chrome",
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  },
});
