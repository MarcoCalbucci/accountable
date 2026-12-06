import { expect, test } from "./fixtures";

// Only reads, so it never changes the data in Docker.

test("the API answers through Caddy", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("application/json");
});

test("the dashboard opens", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Won this month")).toBeVisible();
});

test("a page's address works on a refresh", async ({ page }) => {
  await page.goto("/pipeline");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await expect(page.getByText("Open pipeline")).toBeVisible();
});
