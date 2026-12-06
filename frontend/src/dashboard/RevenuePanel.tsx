import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardFigures } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import ui from "../components/ui.module.css";
import { count, formatLongMonth, formatMoney, formatMonth, formatShortMoney } from "../lib/format";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./dashboard.module.css";

function Change({ figures }: { figures: DashboardFigures }) {
  const change = figures.change_from_last_month;
  const lastMonth = formatLongMonth(figures.months[figures.months.length - 2].month);
  if (change === 0) return <div className={`${styles.change} ${ui.muted}`}>Same as {lastMonth}</div>;
  return (
    <div className={`${styles.change} ${change > 0 ? styles.higher : styles.lower}`}>
      {formatMoney(Math.abs(change))} {change > 0 ? "more" : "less"} than {lastMonth}
    </div>
  );
}

export function RevenuePanel({ figures }: { figures: DashboardFigures }) {
  return (
    <section className={`${ui.panel} ${styles.revenue}`} aria-label="Revenue won">
      <div className={styles.headline}>
        <div>
          <div className={ui.label}>Won this month</div>
          <div className={styles.big} data-testid="won-this-month">
            {formatMoney(figures.won_this_month)}
          </div>
          <Change figures={figures} />
        </div>
        <div>
          <div className={ui.label}>Won in the last 6 months</div>
          <div className={styles.figure} data-testid="won-six-months">
            {formatMoney(figures.won_value)}
          </div>
          <div className={ui.panelNote}>
            {count(figures.won_count, "deal")} won, {figures.lost_count} lost
          </div>
        </div>
      </div>
      <div>
        <h2 className={ui.panelTitle}>
          Revenue won <span className={ui.panelNote}>Last 6 months</span>
        </h2>
        <div className={styles.revenueChart}>
          {figures.won_count === 0 ? (
            <EmptyState small text="No deals won yet." />
          ) : (
            <ResponsiveContainer initialDimension={{ width: 900, height: 200 }}>
              <AreaChart data={figures.months} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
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
                  tickFormatter={formatShortMoney}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tick={{ fill: "var(--ink-muted)", fontSize: 11, fontFamily: "var(--mono)" }}
                />
                <Tooltip
                  cursor={{ stroke: "var(--sea-mist)" }}
                  content={<ChartTooltip>{(month) => <b>{formatMoney(month.revenue)}</b>}</ChartTooltip>}
                />
                <Area
                  type="linear"
                  dataKey="revenue"
                  stroke="var(--sea-green-text)"
                  strokeWidth={2.5}
                  fill="var(--sea-green)"
                  fillOpacity={0.1}
                  dot={{ r: 4, fill: "#fff", fillOpacity: 1, stroke: "var(--sea-green-text)", strokeWidth: 2.5 }}
                  activeDot={{ r: 5, fill: "var(--sea-green-text)", stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
