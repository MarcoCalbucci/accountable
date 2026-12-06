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

test("the links to late, won and lost deals go by the deal, not by its name", async ({ page }) => {
  for (const name of ["Plate glass supply", "Wonder wall", "Lost property app"]) {
    const response = await page.request.post("/api/deals", { data: { name, value: 100 } });
    expect(response.ok()).toBe(true);
  }
  await page.goto("/");
  await page.getByRole("link", { name: "4 late deals, $176,000" }).click();
  await expect(page.getByText("4 of 33 deals")).toBeVisible();
  await page.getByRole("searchbox").fill("cold");
  await expect(page.getByText("1 of 33 deals")).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await page.reload();
  await expect(page.getByText("4 of 33 deals")).toBeVisible();
  await page.getByRole("button", { name: "Show all deals" }).click();
  await expect(page.getByText("33 deals", { exact: true })).toBeVisible();

  for (const [stage, count] of [["Won", 10], ["Lost", 4]] as const) {
    await page.goto("/pipeline");
    await page.getByRole("region", { name: stage }).getByRole("link", { name: "See all in Deals" }).click();
    await expect(page.getByText(`${count} of 33 deals`)).toBeVisible();
  }
});

test("forms work from the keyboard", async ({ page }) => {
  await page.goto("/deals");
  const button = page.getByRole("button", { name: "New deal" });
  await button.press("Enter");
  await expect(page.getByRole("dialog").getByLabel("Name")).toBeFocused();
  await page.keyboard.type("Typed by hand");
  await expect(page.getByRole("dialog").getByLabel("Name")).toHaveValue("Typed by hand");
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();

  const remove = page.getByRole("button", { name: "Delete Sample tracking" });
  await remove.press("Enter");
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();

  await openRecord(page, "contacts", "Maria Chen");
  const actions = page.getByRole("button", { name: "Actions for Talked through the rollout dates" });
  await actions.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Type" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(actions).toBeFocused();
});

test("a deleted deal doesn't come back with the browser's buttons", async ({ browser }) => {
  // A page of its own: the browser logs the 404 in the console, as it should here.
  const page = await browser.newPage();
  await page.goto("/deals?q=inventory");
  await page.getByRole("link", { name: "Inventory sync" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Inventory sync" })).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Delete Inventory sync" }).click();
  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText("Inventory sync deleted.")).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await page.close();
});

test("a won deal can't close after today", async ({ browser }) => {
  // A page of its own: the browser logs the refused save in the console, as it should here.
  const page = await browser.newPage();
  await openRecord(page, "deals", "Booking engine");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Close date").fill("2027-12-02");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("A won or lost deal can't close after today.")).toBeVisible();
  await page.close();
});

test("very long names and values stay inside the page", async ({ page }) => {
  const long = "x".repeat(150);
  const post = async (area: string, data: object) => (await page.request.post(`/api/${area}`, { data })).json();
  const organization = await post("organizations", { name: long, industry: long, website: long });
  const contact = await post("contacts", { name: long, job_title: long, organization_id: organization.id });
  const deal = await post("deals", {
    name: long,
    value: 999_999_999_999,
    close_date: "2027-01-30",
    organization_id: organization.id,
    main_contact_id: contact.id,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
    await page.goto(path);
    await expect(page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first()).toBeVisible();
    const overflow = await page.locator("main").evaluate((main) => main.scrollWidth - main.clientWidth);
    expect(overflow, path).toBe(0);
  }
  await page.goto("/pipeline");
  const card = page.locator("[aria-roledescription]").filter({ hasText: long });
  await expect(card).toBeVisible();
  expect(await card.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});
