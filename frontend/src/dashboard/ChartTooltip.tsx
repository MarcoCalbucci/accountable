import type { ReactNode } from "react";
import type { MonthTotal } from "../api/types";
import { formatLongMonth } from "../lib/format";
import styles from "./dashboard.module.css";

interface Props {
  /** Filled in by Recharts. */
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  children: (month: MonthTotal) => ReactNode;
}

/** The exact figures for the month under the pointer. */
export function ChartTooltip({ active, payload, children }: Props) {
  const month = payload?.[0]?.payload as MonthTotal | undefined;
  if (!active || !month) return null;
  return (
    <div className={styles.tooltip}>
      {formatLongMonth(month.month)} · {children(month)}
    </div>
  );
}
