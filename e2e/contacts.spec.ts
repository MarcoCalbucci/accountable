import { choose, expect, names, openRecord, row, save, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("add a lead, find them, make them a customer, delete them", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: "Status" })).toHaveText("Lead");
  await dialog.getByLabel("Name").fill("Zoe Quill");
  await dialog.getByLabel("Email").fill("zoe");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter an email address such as name@company.com.")).toBeVisible();
  await dialog.getByLabel("Email").fill("zoe@quill.example");
  await choose(page, "Organization", "Juniper Market");
  await save(page);
  await page.reload();
  await expect(page.getByText("41 contacts")).toBeVisible();

  await page.getByRole("searchbox").fill("zoe@quill");
  await expect(row(page, "Zoe Quill")).toContainText("Lead");
  await expect(row(page, "Zoe Quill")).toContainText("Juniper Market");
  await page.getByRole("button", { name: "Edit Zoe Quill" }).click();
  await choose(page, "Status", "Customer");
  await save(page);
  await page.reload();
  await expect(row(page, "Zoe Quill")).toContainText("Customer");

  await page.getByRole("button", { name: "Delete Zoe Quill" }).click();
  await page.getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("No contacts match 'zoe@quill'.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("0 of 40 contacts")).toBeVisible();
});

test("sort and filter by status", async ({ page }) => {
  await page.goto("/contacts");
  await expect(names(page).first()).toHaveText("Aisha Karim");
  await page.getByRole("button", { name: "Name" }).click();
  await expect(names(page).first()).toHaveText("Yusuf Demir");
  for (const status of ["Lead", "Qualified", "Customer"]) {
    const filter = page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: status });
    await filter.click();
    const total = Number((await filter.textContent())!.replace(/\D/g, ""));
    expect(total).toBeGreaterThan(0);
    await expect(page.getByText(`${total} of 40 contacts`)).toBeVisible();
    await expect(names(page)).toHaveCount(total);
    await expect(page.locator("tbody tr td:nth-child(2)")).toHaveText(Array(total).fill(status));
  }
});

test("their page shows their organization, deals and timeline", async ({ page }) => {
  await openRecord(page, "contacts", "Maria Chen");
  await expect(page.getByRole("link", { name: "Acme Freight" })).toBeVisible();
  await expect(page.getByRole("link", { name: "maria.chen@acmefreight.example" })).toHaveAttribute("href", /^mailto:/);
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link")).toHaveText(["Annual renewal"]);
  const entries = page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
  await expect(entries.first()).toContainText("Moved from Proposal to Negotiation");
  await expect(entries.first()).toContainText("on deal: Annual renewal");
  await expect(entries.filter({ hasText: "Check the budget sign-off" })).toHaveCount(1);

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText(
    /Their 1 deal will be kept, with no main contact\. Their 1 activity will be deleted\. 1 activity also linked to a deal will be kept\./,
  );
  await page.getByRole("button", { name: "Delete contact" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await openRecord(page, "deals", "Annual renewal");
  await expect(page.getByText("Check the budget sign-off")).toBeVisible();
});
