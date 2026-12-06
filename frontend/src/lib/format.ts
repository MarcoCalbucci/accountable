import { format, parseISO } from "date-fns";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** $12,500 */
export const formatMoney = (value: number) => dollars.format(value);

/** $150k, for chart axes only */
export const formatShortMoney = (value: number) =>
  value >= 1_000_000
    ? `$${Number((value / 1_000_000).toFixed(2))}m`
    : value >= 1_000
      ? `$${Number((value / 1_000).toFixed(1))}k`
      : `$${value}`;

/** 25% */
export const formatPercent = (value: number) => `${value}%`;

/** Dec 6, 2026 */
export const formatDate = (date: string) => format(parseISO(date), "MMM d, yyyy");

/** Dec 6 */
export const formatShortDate = (date: string) => format(wallTime(date), "MMM d");

/** Sun, Dec 6, 2026 */
export const formatLongDate = (date: string) => format(parseISO(date), "EEE, MMM d, yyyy");

/** Dec 6, 2026, 2:30 PM */
export const formatDateTime = (time: string) => format(wallTime(time), "MMM d, yyyy, h:mm a");

/** Nov */
export const formatMonth = (date: string) => format(parseISO(date), "MMM");

/** November */
export const formatLongMonth = (date: string) => format(parseISO(date), "MMMM");

/** Late · 5 days */
export const formatLate = (days: number) => `Late · ${count(days, "day")}`;

/** 1 deal, 2 deals */
export const count = (n: number, singular: string, plural = `${singular}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? singular : plural}`;

/** "2026-12-06T14:30" from a time the backend sent, for a date and time field. */
export const toInputTime = (time: string) => time.slice(0, 16);

/**
 * The backend writes times in the app's time zone, so the date and time in the text are the ones
 * to show. Dropping the offset keeps the browser from turning them into its own time zone.
 */
function wallTime(time: string): Date {
  return parseISO(time.slice(0, 16));
}
