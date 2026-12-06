import type { Locator, Page } from "@playwright/test";
import { expect, row, save, startFromSampleData, test } from "./fixtures";

startFromSampleData();

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const cards = (page: Page, name: string) => column(page, name).locator("[aria-roledescription]");
const card = (page: Page, name: string) => page.locator("[aria-roledescription]").filter({ hasText: name });

/** The names on a column's cards, top to bottom. */
const order = (page: Page, name: string) =>
  cards(page, name).evaluateAll((items) => items.map((item) => item.firstElementChild!.textContent));

/** Drags with the mouse in small steps, the way a hand does, to the top or bottom half of a target. */
async function drag(page: Page, from: Locator, to: Locator, half: "top" | "bottom") {
  const start = (await from.boundingBox())!;
  const end = (await to.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 12, start.y + start.height / 2 + 4, { steps: 4 });
  const y = end.y + end.height * (half === "top" ? 0.2 : 0.8);
  await page.mouse.move(end.x + end.width / 2, y, { steps: 20 });
  await page.mouse.move(end.x + end.width / 2 + 2, y, { steps: 2 });
  await page.waitForTimeout(250); // the other cards making room
  await page.mouse.up();
}

const saved = (page: Page) => page.waitForResponse((response) => response.url().endsWith("/move") && response.ok());

test("drag to another column: the totals change before the save ends", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("open-expected")).toHaveText("$272,500");

  // Hold the save until the totals have been checked.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/move", async (route) => {
    await held;
    await route.continue();
  });
  await drag(page, card(page, "Kiln monitoring"), card(page, "Payroll module"), "top");
  await expect(column(page, "Proposal").getByTestId("column-value")).toHaveText("$232,000");
  await expect(column(page, "Proposal").getByText("Expected $120,500")).toBeVisible();
  await expect(column(page, "Qualified").getByTestId("column-value")).toHaveText("$108,000");
  await expect(page.getByTestId("open-value")).toHaveText("$612,000");
  await expect(page.getByTestId("open-expected")).toHaveText("$284,000");
  await expect(card(page, "Kiln monitoring")).toContainText("50%");

  const response = saved(page);
  release();
  await response;
  await expect(page.getByText("Kiln monitoring moved to Proposal.")).toBeVisible();
  const landed = ["ERP connector", "Kiln monitoring", "Payroll module", "Cold chain alerts", "Campus Wi-Fi analytics"];
  expect(await order(page, "Proposal")).toEqual(landed);
  await page.reload();
  await expect(cards(page, "Proposal")).toHaveCount(5);
  expect(await order(page, "Proposal")).toEqual(landed);
  await expect(page.getByTestId("open-expected")).toHaveText("$284,000");

  await page.goto("/deals?q=kiln");
  await expect(row(page, "Kiln monitoring")).toContainText("Proposal");
  await expect(row(page, "Kiln monitoring")).toContainText("50%");
});

test("drag higher and lower in a column, and it stays after a refresh", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(cards(page, "New")).toHaveCount(5);
  let response = saved(page);
  await drag(page, card(page, "Till upgrade"), card(page, "Clinic scheduling suite"), "top");
  await response;
  const higher = ["Fleet telematics pilot", "Till upgrade", "Clinic scheduling suite", "Warehouse sensors", "Training licenses"];
  await expect.poll(() => order(page, "New")).toEqual(higher);
  await page.reload();
  await expect.poll(() => order(page, "New")).toEqual(higher);

  response = saved(page);
  await drag(page, card(page, "Fleet telematics pilot"), card(page, "Training licenses"), "bottom");
  await response;
  const lower = [...higher.slice(1), higher[0]];
  await expect.poll(() => order(page, "New")).toEqual(lower);
  await page.reload();
  await expect.poll(() => order(page, "New")).toEqual(lower);
});

test("drop below the last card of a column, and into an empty one", async ({ page }) => {
  await page.goto("/pipeline");
  for (const name of ["Annual renewal", "Booking analytics", "Lab data platform"]) {
    const response = saved(page);
    const target = (await cards(page, "Qualified").last().boundingBox())!;
    const from = (await card(page, name).boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(from.x + 30, from.y + 30, { steps: 5 });
    await page.mouse.move(target.x + 60, target.y + target.height + 150, { steps: 20 });
    await page.waitForTimeout(250);
    await page.mouse.up();
    await response;
    await expect.poll(async () => (await order(page, "Qualified")).at(-1)).toBe(name);
  }
  await expect(cards(page, "Negotiation")).toHaveCount(0);
  const response = saved(page);
  await drag(page, card(page, "ERP connector"), column(page, "Negotiation"), "bottom");
  await response;
  await page.reload();
  await expect.poll(() => order(page, "Negotiation")).toEqual(["ERP connector"]);
});

test("a card dropped off the board goes back", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await order(page, "New");
  const moves: string[] = [];
  page.on("request", (request) => request.url().endsWith("/move") && moves.push(request.url()));
  const from = (await card(page, before[0]!).boundingBox())!;
  const proposal = (await column(page, "Proposal").boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(proposal.x + 60, proposal.y + 200, { steps: 20 });
  await expect(column(page, "Proposal").getByText(before[0]!)).toBeAttached();
  await page.mouse.move(proposal.x + 60, 20, { steps: 20 });
  await expect(column(page, "New").getByText(before[0]!)).toBeAttached();
  await page.mouse.up();
  await expect.poll(() => order(page, "New")).toEqual(before);
  expect(moves).toEqual([]);
});

test("move with the keyboard, and open with Enter", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(cards(page, "New")).toHaveCount(5);
  const first = (await order(page, "New"))[0]!;

  let response = saved(page);
  await card(page, first).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await response;
  await expect.poll(async () => (await order(page, "New"))[1]).toBe(first);

  response = saved(page);
  await card(page, first).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await response;
  await expect(column(page, "Qualified").getByText(first)).toBeVisible();

  await card(page, first).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await expect(column(page, "Qualified").getByText(first)).toBeVisible();
  await expect(card(page, first)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: first })).toBeVisible();
});

test("add a deal in a column: it starts there, at the top", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "New deal at Proposal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: "Stage" })).toHaveText("Proposal");
  await dialog.getByLabel("Name").fill("Solar survey");
  await dialog.getByLabel("Value").fill("7000");
  await save(page);
  await expect.poll(async () => (await order(page, "Proposal"))[0]).toBe("Solar survey");
  await page.reload();
  await expect.poll(async () => (await order(page, "Proposal"))[0]).toBe("Solar survey");
  await expect(card(page, "Solar survey")).toContainText("50%");
});

test("search shows some cards, and the totals still count them all", async ({ page }) => {
  await page.goto("/pipeline");
  const value = await page.getByTestId("open-value").textContent();
  await page.getByRole("searchbox").fill("acme");
  await expect(page.getByText(/Showing 2 of \d+ deals\. Totals include all of them\./)).toBeVisible();
  await expect(page.locator("[aria-roledescription]")).toHaveCount(2);
  await expect(page.getByTestId("open-value")).toHaveText(value!);
});

test("late cards stand out, a click opens a deal, and Won links to Deals", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(card(page, "Cold chain alerts")).toContainText("Late · 9 days");
  await expect(page.getByTestId("open-late")).toHaveText("4");
  await card(page, "Cold chain alerts").click();
  await expect(page.getByRole("heading", { level: 1, name: "Cold chain alerts" })).toBeVisible();
  await page.goBack();
  await column(page, "Won").getByRole("link", { name: "See all in Deals" }).click();
  await expect(page.getByText("10 of 31 deals")).toBeVisible();
});

test("a failed save puts the card back and says why", async ({ browser }) => {
  // A page of its own: the browser logs the failed request in the console, as it should here.
  const page = await browser.newPage();
  await page.goto("/pipeline");
  await page.route("**/move", (route) => route.abort());
  const before = await page.getByTestId("open-value").textContent();
  await drag(page, card(page, "Cold chain alerts"), cards(page, "Lost").first(), "top");
  await expect(page.getByText(/The card went back to where it was\. Can't reach Accountable/)).toBeVisible();
  await expect(column(page, "Proposal").getByText("Cold chain alerts")).toBeVisible();
  await expect(page.getByTestId("open-value")).toHaveText(before!);
  await page.close();
});

test("says so when the backend can't be reached", async ({ browser }) => {
  const page = await browser.newPage();
  await page.route(/localhost:\d+\/api\//, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText(
    "Can't reach Accountable. Check that it's still running, then refresh.",
  );
  await page.close();
});
