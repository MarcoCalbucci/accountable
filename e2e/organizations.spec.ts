import { expect, names, openRecord, row, save, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("add, search, sort, edit and delete", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await dialog.getByLabel("Name").fill("Zephyr Sails");
  await dialog.getByLabel("Website").fill("zephyrsails.example");
  await dialog.getByLabel("Industry").fill("Marine");
  await save(page);
  await page.reload();
  await expect(page.getByText("16 organizations")).toBeVisible();

  await page.getByRole("searchbox").fill("MARINE");
  await expect(page.getByText("1 of 16 organizations")).toBeVisible();
  await expect(row(page, "Zephyr Sails").getByRole("link", { name: "zephyrsails.example" })).toHaveAttribute(
    "href",
    "https://zephyrsails.example",
  );
  await page.getByRole("button", { name: "Edit Zephyr Sails" }).click();
  await dialog.getByLabel("Name").fill("Zephyr Yachts");
  await save(page);
  await page.reload();
  await expect(row(page, "Zephyr Yachts")).toBeVisible();

  await page.getByRole("searchbox").fill("");
  await expect(names(page).first()).toHaveText("Acme Freight");
  await page.getByRole("button", { name: "Name" }).click();
  await expect(names(page).first()).toHaveText("Zephyr Yachts");
  await page.getByRole("button", { name: "Open value" }).click();
  await page.getByRole("button", { name: "Open value" }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("$84,000"); // Brightwater Health

  await page.getByRole("button", { name: "Delete Zephyr Yachts" }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("Zephyr Yachts deleted.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("15 organizations")).toBeVisible();
});

test("its page shows its contacts, deals and timeline, and deleting it keeps them", async ({ page }) => {
  await openRecord(page, "organizations", "Harbor Cold Storage");
  const contacts = page.getByRole("region", { name: "Contacts" });
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(contacts.getByRole("link")).toHaveText(["Grace Okafor", "Luis Romero"]);
  await expect(deals.getByRole("link")).toHaveText(["Cold chain alerts", "Warehouse sensors"]);
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.getByText("Send the revised quote")).toBeVisible();
  await expect(timeline.getByRole("button")).toHaveCount(0);
  await expect(timeline.getByRole("checkbox")).toHaveCount(0);

  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "Its 2 contacts and 2 deals will be kept, with no organization. This can't be undone.",
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  await page.goto("/contacts?q=Grace Okafor");
  await expect(row(page, "Grace Okafor").getByRole("cell").nth(2)).toHaveText("");
  await page.goto("/deals?q=Cold chain alerts");
  await expect(row(page, "Cold chain alerts").getByRole("cell").nth(1)).toHaveText("");
});
