import { expect, test } from "vitest";
import { META, makeDeal } from "../test/helpers";
import { column, moveDeal, openTotals, placeInColumn, totals } from "./boardTotals";

const DEALS = [
  makeDeal({ id: 1, value: 1000, position: 0 }),
  makeDeal({ id: 2, value: 505, position: 1, close_date: "2026-12-01", days_late: 5 }),
  makeDeal({ id: 3, value: 2000, position: 2, probability: 30, set_by_hand: true }),
  makeDeal({ id: 4, stage: "proposal", probability: 50, value: 400, position: 0 }),
  makeDeal({ id: 5, stage: "won", probability: 100, value: 9000, position: 0, recently_closed: false }),
  makeDeal({ id: 6, stage: "won", probability: 100, value: 7000, position: 1, recently_closed: true }),
  makeDeal({ id: 7, stage: "lost", probability: 0, value: 300, position: 0, recently_closed: true }),
];
const ids = (deals: typeof DEALS, stage: "new" | "proposal" | "won") => column(deals, stage).map((deal) => deal.id);

test("a column's totals", () => {
  // 100 + 50.5 + 600, rounded once at the end
  expect(totals(column(DEALS, "new"))).toEqual({ count: 3, value: 3505, expected: 751, late: 1 });
});

test("the board's totals leave Won and Lost out", () => {
  expect(openTotals(DEALS)).toEqual({ count: 4, value: 3905, expected: 951, late: 1 });
});

test("Won shows the last six months only", () => {
  expect(ids(DEALS, "won")).toEqual([6]);
});

test("moving to another open column", () => {
  const after = moveDeal(DEALS, 3, "proposal", 1, META);
  expect(ids(after, "new")).toEqual([1, 2]);
  expect(ids(after, "proposal")).toEqual([4, 3]);
  expect(after.find((deal) => deal.id === 3)).toMatchObject({
    probability: 50,
    set_by_hand: false,
    expected_revenue: 1000,
  });
  expect(totals(column(after, "proposal"))).toMatchObject({ value: 2400, expected: 1200 });
  expect(openTotals(after).value).toBe(openTotals(DEALS).value);
});

test("winning a late deal takes it out of the board's totals", () => {
  const after = moveDeal(DEALS, 2, "won", 0, META);
  expect(after.find((deal) => deal.id === 2)).toMatchObject({
    probability: 100,
    close_date: "2026-12-06",
    days_late: 0,
    recently_closed: true,
  });
  expect(openTotals(after)).toMatchObject({ count: 3, value: 3400, late: 0 });
});

test("reopening keeps the close date, so it can be late", () => {
  const closed = [makeDeal({ id: 1, stage: "won", close_date: "2026-12-04", recently_closed: true })];
  expect(moveDeal(closed, 1, "new", 0, META)[0]).toMatchObject({ close_date: "2026-12-04", days_late: 2 });
});

test("moving within a column changes only the order", () => {
  const after = moveDeal(DEALS, 3, "new", 0, META);
  expect(ids(after, "new")).toEqual([3, 1, 2]);
  expect(after.find((deal) => deal.id === 3)).toMatchObject({ probability: 30, set_by_hand: true });
  expect(openTotals(after)).toEqual(openTotals(DEALS));
});

test("the place counts the cards that aren't shown", () => {
  expect(placeInColumn(DEALS, 4, "new", [1, 4, 3])).toBe(1); // 2 is hidden by a search
  expect(placeInColumn(DEALS, 4, "new", [4, 3])).toBe(2); // 1 and 2 are hidden
  expect(placeInColumn(DEALS, 4, "won", [6, 4])).toBe(2); // 5 is older than six months
  expect(placeInColumn(DEALS, 1, "new", [2, 3, 1])).toBe(2);
  expect(placeInColumn(DEALS, 1, "negotiation", [1])).toBe(0);
});
