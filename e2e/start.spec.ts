import { expect, names, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("opens on the dashboard, and every page shows sample data", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByRole("navigation", { name: "Main" });
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(rail.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("won-this-month")).toHaveText("$48,000");

  await rail.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByText("16 open deals")).toBeVisible();
  await rail.getByRole("link", { name: "Deals" }).click();
  await expect(page.getByText("30 deals")).toBeVisible();
  await expect(names(page)).toHaveCount(25);
  await rail.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("40 contacts")).toBeVisible();
  await rail.getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await expect(names(page)).toHaveCount(15);
});

test("uses nothing from the internet", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!/^(data:|blob:|http:\/\/localhost:)/.test(request.url())) outside.push(request.url());
  });
  for (const path of ["/", "/pipeline", "/deals", "/contacts/1"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(outside).toEqual([]);
});

test("table headings stay in view", async ({ page }) => {
  await page.goto("/contacts");
  await expect(names(page)).toHaveCount(25);
  await names(page).last().scrollIntoViewIfNeeded();
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 2000);
  await expect(page.getByRole("button", { name: "Next" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Job title" })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "test-results/screens/contacts-scrolled.png" });
});
