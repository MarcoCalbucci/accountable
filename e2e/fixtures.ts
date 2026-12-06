import { type Locator, type Page, test as base, expect } from "@playwright/test";
import { seed } from "./environment";

/** A page that fails its test on any error or warning in the browser's console. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await use(page);
    expect(problems, "the browser's console").toEqual([]);
  },
});

export { expect };

/** Starts a file's tests from the sample data, whatever ran before. */
export function startFromSampleData() {
  test.beforeAll(() => seed());
}

export const row = (page: Page, name: string): Locator =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

/** The names in a table, top to bottom. */
export const names = (page: Page): Locator => page.locator("tbody tr td:first-child");

export async function choose(page: Page, label: string | RegExp, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export async function save(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** Opens a record from its table, found with the search. */
export async function openRecord(page: Page, area: "deals" | "contacts" | "organizations", name: string) {
  await page.goto(`/${area}?q=${encodeURIComponent(name)}`);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
