import { expect, openRecord, startFromSampleData, test } from "./fixtures";

// A picture of every screen, to compare with the mockups by eye.
const folder = "test-results/screens";
startFromSampleData();

for (const [name, path] of [
  ["dashboard", "/"],
  ["pipeline", "/pipeline"],
  ["deals", "/deals"],
  ["contacts", "/contacts"],
  ["organizations", "/organizations"],
]) {
  test(name, async ({ page }) => {
    for (const [width, height] of [
      [1440, 900],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.getByText("Annual renewal").or(page.getByText("Acme Freight")).first()).toBeVisible();
      const overflow = await page.evaluate(() => {
        const main = document.querySelector("main")!;
        return main.scrollWidth - main.clientWidth;
      });
      expect(overflow, "no sideways scrolling").toBeLessThanOrEqual(0);
      await page.screenshot({ path: `${folder}/${name}-${width}.png` });
    }
  });
}

test("record pages", async ({ page }) => {
  for (const [area, name] of [
    ["deals", "Cold chain alerts"],
    ["contacts", "Maria Chen"],
    ["organizations", "Acme Freight"],
  ] as const) {
    await openRecord(page, area, name);
    await expect(page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first()).toBeVisible();
    await page.screenshot({ path: `${folder}/${area}-page.png` });
  }
});

test("dialogs, recent activity and not found", async ({ page }) => {
  await page.goto("/deals?q=payroll");
  for (const [button, name] of [
    ["New deal", "deal-form"],
    ["Edit Payroll module", "deal-edit-form"],
    ["Delete Payroll module", "delete-deal"],
  ]) {
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("combobox", { name: "Main contact" }).or(page.getByText(/stage history/))).toBeVisible();
    await page.screenshot({ path: `${folder}/${name}.png` });
    await page.keyboard.press("Escape");
  }
  await page.goto("/");
  await page.getByRole("tab", { name: "Recent activity" }).click();
  await page.screenshot({ path: `${folder}/dashboard-recent.png` });
  await page.goto("/nowhere");
  await expect(page.getByText("There's nothing at this address.")).toBeVisible();
  await page.screenshot({ path: `${folder}/not-found.png` });
});
