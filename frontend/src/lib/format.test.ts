import { expect, test } from "vitest";
import {
  count,
  formatDate,
  formatDateTime,
  formatLate,
  formatLongDate,
  formatMoney,
  formatPercent,
  formatShortDate,
  formatShortMoney,
} from "./format";

test("money", () => {
  expect(formatMoney(12500)).toBe("$12,500");
  expect(formatMoney(0)).toBe("$0");
  expect([0, 500, 2500, 150_000, 1_250_000].map(formatShortMoney)).toEqual(["$0", "$500", "$2.5k", "$150k", "$1.25m"]);
});

test("dates", () => {
  expect(formatDate("2026-12-06")).toBe("Dec 6, 2026");
  expect(formatLongDate("2026-12-06")).toBe("Sun, Dec 6, 2026");
  expect(formatShortDate("2026-12-06")).toBe("Dec 6");
});

test("times show as the backend wrote them, whatever the browser's time zone", () => {
  expect(formatDateTime("2026-12-06T14:30:00+01:00")).toBe("Dec 6, 2026, 2:30 PM");
  expect(formatDateTime("2026-12-06T14:30:00-08:00")).toBe("Dec 6, 2026, 2:30 PM");
  expect(formatShortDate("2026-12-06T23:59:00+14:00")).toBe("Dec 6");
});

test("percentages, late and counts", () => {
  expect(formatPercent(25)).toBe("25%");
  expect(formatLate(1)).toBe("Late · 1 day");
  expect(formatLate(5)).toBe("Late · 5 days");
  expect([count(1, "deal"), count(0, "deal"), count(2, "activity", "activities")]).toEqual([
    "1 deal",
    "0 deals",
    "2 activities",
  ]);
});
