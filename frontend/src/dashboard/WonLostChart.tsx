import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthTotal } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import ui from "../components/ui.module.css";
import { formatMonth } from "../lib/format";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./dashboard.module.css";

export function WonLostChart({ months }: { months: MonthTotal[] }) {
  const isEmpty = months.every((month) => month.won === 0 && month.lost === 0);
  const highest = Math.max(...months.flatMap((month) => [month.won, month.lost]));
  return (
    <section className={`${ui.panel} ${styles.wonLost}`} aria-label="Deals won and lost">
      <div className={ui.panelTitle}>
        <h2 className={ui.panelTitle}>Deals won and lost</h2>
        <span className={styles.legend}>
          <span>
            <i style={{ background: "var(--ink)" }} />
            Won
          </span>
          <span>
            <i style={{ background: "var(--lost-grey)" }} />
            Lost
          </span>
        </span>
      </div>
      {isEmpty ? (
        <EmptyState small text="No deals won or lost yet." />
      ) : (
        <div className={styles.wonLostChart}>
          <ResponsiveContainer initialDimension={{ width: 360, height: 330 }}>
            <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={3} maxBarSize={18}>
              <CartesianGrid vertical={false} stroke="var(--grid-line)" />
              <XAxis
                dataKey="month"
                tickFormatter={formatMonth}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                interval={0}
                tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
              />
              <YAxis
                allowDecimals={false}
                // With a handful of deals a month, one line for each whole number.
                ticks={highest <= 6 ? Array.from({ length: highest + 1 }, (_, deals) => deals) : undefined}
                domain={[0, highest]}
                axisLine={false}
                tickLine={false}
                width={28}
                tick={{ fill: "var(--ink-muted)", fontSize: 11, fontFamily: "var(--mono)" }}
              />
              <Tooltip
                cursor={{ fill: "var(--tint)" }}
                content={
                  <ChartTooltip>
                    {(month) => (
                      <>
                        <b>{month.won}</b> won, <b>{month.lost}</b> lost
                      </>
                    )}
                  </ChartTooltip>
                }
              />
              <Bar dataKey="won" fill="var(--ink)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="lost" fill="var(--lost-grey)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
