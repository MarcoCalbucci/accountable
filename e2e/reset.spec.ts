import { seed } from "./environment";
import { expect, openRecord, save, startFromSampleData, test } from "./fixtures";

startFromSampleData();
test.afterAll(() => seed());

test("the reset command brings back the sample data", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Mine");
  await save(page);
  await expect(page.getByText("16 organizations")).toBeVisible();
  seed();
  await page.reload();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await expect(page.getByText("Mine")).toBeHidden();
});

test("the empty command leaves every screen in its empty state", async ({ page }) => {
  seed("--empty");
  for (const [path, text] of [
    ["/", "No deals won yet."],
    ["/pipeline", "0 open deals"],
    ["/deals", "No deals yet. Add the first one."],
    ["/contacts", "No contacts yet. Add the first one."],
    ["/organizations", "No organizations yet. Add the first one."],
  ]) {
    await page.goto(path);
    await expect(page.getByText(text)).toBeVisible();
    await page.screenshot({ path: `test-results/screens/empty${path.replace("/", "-")}.png` });
  }
  await page.goto("/");
  await expect(page.getByText("No follow-ups due in the next 14 days.")).toBeVisible();

  // The first records go in without any others to link to.
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("First Person");
  await save(page);
  await openRecord(page, "contacts", "First Person");
  await expect(page.getByText("No activity yet. Log the first one above.")).toBeVisible();
});
