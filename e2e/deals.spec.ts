import { choose, expect, names, openRecord, row, save, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("add, search, sort, edit and delete", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Zinc coating");
  await dialog.getByLabel("Value").fill("$12,500");
  await dialog.getByLabel("Expected close date").fill("2027-03-01");
  await choose(page, "Organization", "Atlas Machining");
  await choose(page, "Main contact", "Tom Becker");
  await save(page);
  await page.reload();
  await expect(page.getByText("31 deals")).toBeVisible();

  await page.getByRole("searchbox").fill("zinc");
  await expect(row(page, "Zinc coating").getByRole("cell")).toHaveText([
    "Zinc coating",
    "Atlas Machining",
    "Tom Becker",
    "New",
    "$12,500",
    "10%",
    "$1,250",
    "Mar 1, 2027",
    "",
  ]);

  await page.getByRole("button", { name: "Edit Zinc coating" }).click();
  await choose(page, "Stage", "Proposal");
  await expect(dialog.getByLabel("Probability")).toHaveValue("50");
  await dialog.getByLabel("Probability").fill("40");
  await save(page);
  await expect(page.getByText("Zinc coating moved to Proposal.")).toBeVisible();
  await page.reload();
  await expect(row(page, "Zinc coating")).toContainText("Proposal");
  await expect(row(page, "Zinc coating")).toContainText("40%");
  await expect(row(page, "Zinc coating").getByRole("img", { name: "Set by hand" })).toBeVisible();

  await page.getByRole("searchbox").fill("");
  await expect(names(page).first()).toHaveText("Sample tracking"); // the oldest close date
  await page.getByRole("button", { name: "Value", exact: true }).click();
  await expect(names(page).first()).toHaveText("Till upgrade");
  await page.getByRole("button", { name: "Value", exact: true }).click();
  await expect(names(page).first()).toHaveText("Annual renewal");

  await page.goto("/deals?q=zinc");
  await page.getByRole("button", { name: "Delete Zinc coating" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Its stage history will be deleted.");
  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText("0 of 30 deals")).toBeVisible();
  await page.reload();
  await expect(page.getByText("0 of 30 deals")).toBeVisible();
});

test("late deals stand out", async ({ page }) => {
  await page.goto("/deals?q=late ·");
  await expect(page.getByText("4 of 30 deals")).toBeVisible();
  await expect(row(page, "Cold chain alerts")).toContainText("Late · 9 days");
  await openRecord(page, "deals", "Cold chain alerts");
  await expect(page.getByText("Late · 9 days")).toBeVisible();
});

test("a deal's address survives a refresh and the back button", async ({ page }) => {
  await page.goto("/deals?q=kiln");
  await row(page, "Kiln monitoring").getByRole("cell").nth(4).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Kiln monitoring" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("kiln");
});
