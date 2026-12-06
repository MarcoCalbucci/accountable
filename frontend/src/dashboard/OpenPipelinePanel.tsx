import { Link } from "react-router";
import type { DashboardFigures } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import ui from "../components/ui.module.css";
import { count, formatMoney } from "../lib/format";
import styles from "./dashboard.module.css";
import { Funnel } from "./Funnel";
import { PipelineSplit } from "./PipelineSplit";

export function OpenPipelinePanel({ figures }: { figures: DashboardFigures }) {
  const pipeline = figures.open_pipeline;
  return (
    <section className={ui.panel} aria-label="Open pipeline">
      <h2 className={ui.panelTitle}>
        Open pipeline <span className={ui.panelNote}>{count(pipeline.count, "open deal")}</span>
      </h2>
      <div className={styles.openFigures}>
        <div>
          <div className={ui.label}>Value</div>
          <div className={styles.figure} data-testid="open-value">
            {formatMoney(pipeline.value)}
          </div>
        </div>
        <div>
          <div className={ui.label}>Expected revenue</div>
          <div className={styles.figure} data-testid="open-expected">
            {formatMoney(pipeline.expected_revenue)}
          </div>
        </div>
        <div>
          <div className={ui.label}>Late</div>
          {pipeline.late_count ? (
            <Link
              to="/deals?show=late"
              className={`${styles.figure} ${styles.late}`}
              aria-label={`${count(pipeline.late_count, "late deal")}, ${formatMoney(pipeline.late_value)}`}
            >
              {pipeline.late_count} <small>{formatMoney(pipeline.late_value)}</small>
            </Link>
          ) : (
            <div className={styles.figure}>0</div>
          )}
        </div>
      </div>
      {pipeline.value > 0 && <PipelineSplit stages={pipeline.stages} />}
      <h2 className={ui.panelTitle}>
        Sales funnel <span className={ui.panelNote}>Value that reached each stage</span>
      </h2>
      {figures.funnel.some((step) => step.count > 0) ? (
        <Funnel steps={figures.funnel} />
      ) : (
        <EmptyState small text="No deals yet." />
      )}
    </section>
  );
}
