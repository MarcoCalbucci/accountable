import { expect, openRecord, startFromSampleData, test } from "./fixtures";

startFromSampleData();

test("a call with a follow-up shows on the deal, its contact and the dashboard", async ({ page }) => {
  await openRecord(page, "deals", "Kiln monitoring");
  const box = page.getByRole("form", { name: "Log activity" });
  const entries = page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
  await box.getByRole("button", { name: "Call" }).click();
  await box.getByLabel("Description").fill("Ask for the kiln drawings");
  await box.getByLabel("Follow-up date").fill("2026-12-09");
  await box.getByRole("button", { name: "Save" }).click();
  await expect(entries.first()).toContainText("Ask for the kiln drawings");
  await expect(entries.first()).toContainText("Follow-up Dec 9, 2026");
  await expect(entries.first().getByRole("img", { name: "Call" })).toBeVisible();
  await expect(box.getByLabel("Description")).toHaveValue("");

  await page.getByRole("link", { name: "Ingrid Solberg" }).click();
  await expect(entries.first()).toContainText("Ask for the kiln drawings");
  await expect(entries.first()).toContainText("on deal: Kiln monitoring");

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("list", { name: "Next 14 days" })).toContainText("Ask for the kiln drawings");
  await expect(page.getByRole("tab", { name: "Follow-ups · 8" })).toBeVisible();

  // Edit it, then delete it.
  await openRecord(page, "deals", "Kiln monitoring");
  await page.getByRole("button", { name: "Actions for Ask for the kiln drawings" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Description").fill("Ask for the new drawings");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(entries.first()).toContainText("Ask for the new drawings");
  await page.reload();
  await page.getByRole("button", { name: "Actions for Ask for the new drawings" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Activity deleted.")).toBeVisible();
  await expect(entries.filter({ hasText: "Ask for the new drawings" })).toHaveCount(0);
});

test("log on a contact, at another time and about one of their deals", async ({ page }) => {
  await openRecord(page, "contacts", "Jane Park");
  const box = page.getByRole("form", { name: "Log activity" });
  await box.getByLabel("Description").fill("Met at the depot");
  await box.getByLabel("When").fill("2026-12-04T14:30");
  await box.getByRole("combobox", { name: "Deal" }).click();
  await page.getByRole("option", { name: "Fleet tracking" }).click();
  await box.getByRole("button", { name: "Save" }).click();
  const entry = page.getByRole("region", { name: "Timeline" }).getByRole("listitem").filter({ hasText: "Met at the depot" });
  await expect(entry).toContainText("Dec 4, 2026, 2:30 PM");
  await expect(entry).toContainText("on deal: Fleet tracking");
});

test("stage changes appear by themselves and can't be edited", async ({ page }) => {
  await openRecord(page, "deals", "ERP connector");
  await page.getByRole("group", { name: "Stage" }).getByRole("button", { name: "Negotiation" }).click();
  await expect(page.getByText("ERP connector moved to Negotiation.")).toBeVisible();
  const entries = page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
  await expect(entries.first()).toContainText("Moved from Proposal to Negotiation");
  await expect(entries.first().getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: "Mark lost" }).click();
  await expect(page.getByText("ERP connector lost. Close date set to Dec 6, 2026.")).toBeVisible();
  await expect(entries.first()).toContainText("Moved from Negotiation to Lost");
});

test("mark a follow-up done on the dashboard, and not done on the timeline", async ({ page }) => {
  await page.goto("/");
  const overdue = page.getByRole("list", { name: "Overdue" });
  await expect(overdue).toContainText("9d late");
  await page.getByRole("checkbox", { name: "Mark done: Send the revised quote" }).click();
  await expect(overdue).not.toContainText("Send the revised quote");
  await page.reload();
  await expect(overdue).toContainText("Call back about the legal review");
  await expect(overdue).not.toContainText("Send the revised quote");

  await openRecord(page, "deals", "Cold chain alerts");
  const checkbox = page.getByRole("checkbox", { name: "Follow-up done: Send the revised quote" });
  await expect(checkbox).toBeChecked();
  await checkbox.click();
  await expect(page.getByText("Overdue by 9 days")).toBeVisible();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(overdue).toContainText("Send the revised quote");
});
