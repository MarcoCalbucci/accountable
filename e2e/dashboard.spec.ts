import { expect, openRecord, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("the figures match the sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Sun, Dec 6, 2026")).toBeVisible();
  const revenue = page.getByRole("region", { name: "Revenue won" });
  await expect(revenue).toContainText("$48,000");
  await expect(revenue).toContainText("$26,500 less than November");
  await expect(revenue).toContainText("$321,000");
  await expect(revenue).toContainText("10 deals won, 4 lost");

  const pipeline = page.getByRole("region", { name: "Open pipeline" });
  await expect(pipeline).toContainText("16 open deals");
  await expect(page.getByTestId("open-value")).toHaveText("$612,000");
  await expect(page.getByTestId("open-expected")).toHaveText("$272,500");
  await expect(pipeline).toContainText("New 16%");
  await expect(pipeline.getByRole("listitem")).toContainText(["$993,000", "$953,000", "$751,000", "$525,000", "$321,000"]);
  await expect(page.getByRole("list", { name: "Overdue" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("list", { name: "Next 14 days" }).getByRole("listitem").first()).toContainText("Today");

  await page.getByRole("link", { name: "4 late deals, $176,000" }).click();
  await expect(page.getByText("4 of 30 deals")).toBeVisible();
});

test("the charts give the exact figure on hover", async ({ page }) => {
  await page.goto("/");
  const points = page.getByRole("region", { name: "Revenue won" }).locator(".recharts-area-dot");
  await expect(points).toHaveCount(6);
  await points.nth(4).hover({ force: true });
  await expect(page.getByText("November · $74,500")).toBeVisible();
  await page.getByRole("region", { name: "Deals won and lost" }).locator(".recharts-bar-rectangle path").first().hover();
  await expect(page.getByText("July · 1 won, 1 lost")).toBeVisible();
  await page.getByRole("list", { name: "Sales funnel" }).locator("[style*=height]").nth(1).hover();
  await expect(page.getByRole("tooltip")).toContainText("Qualified · $953,000 in 25 deals, 96% of New");
});

test("marking a deal won shows everywhere", async ({ page }) => {
  await openRecord(page, "deals", "ERP connector");
  await page.getByRole("button", { name: "Mark won" }).click();
  await expect(
    page.getByText("ERP connector won. Close date set to Dec 6, 2026. Priya Raman is now a customer."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("won-this-month")).toHaveText("$112,000");
  await expect(page.getByText("$37,500 more than November")).toBeVisible();
  await expect(page.getByTestId("open-value")).toHaveText("$548,000");
  await expect(page.getByRole("list", { name: "Sales funnel" }).getByRole("listitem").last()).toContainText("$385,000");
  await page.getByRole("tab", { name: "Recent activity" }).click();
  const recent = page.getByRole("tabpanel").getByRole("listitem");
  await expect(recent).toHaveCount(10);
  await expect(recent.first()).toContainText("Moved from Proposal to Won · ERP connector");

  await openRecord(page, "contacts", "Priya Raman");
  await expect(page.getByText("Customer", { exact: true })).toBeVisible();
});

test("from the dashboard, a customer's whole story is a few clicks away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Annual renewal" }).first().click();
  await page.getByRole("link", { name: "Acme Freight" }).click();
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link")).toHaveText([
    "Jane Park",
    "Maria Chen",
    "Owen Hartley",
  ]);
  await expect(page.getByRole("region", { name: "Deals" })).toContainText("Annual renewal");
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.getByRole("listitem").first()).toContainText("Moved from Proposal to Negotiation"); // last
  await expect(timeline).toContainText("Follow-up Dec 10, 2026"); // next
});

test("add a deal from the dashboard", async ({ page }) => {
  await page.goto("/");
  const before = await page.getByText(/\d+ open deals/).textContent();
  await page.getByRole("button", { name: "New deal" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Quick win");
  await page.getByRole("dialog").getByLabel("Value").fill("1000");
  await page.keyboard.press("Enter");
  await expect(page.getByText(`${parseInt(before!) + 1} open deals`)).toBeVisible();
});
