import { Link } from "react-router";
import type { Deal } from "../api/types";
import { formatDate, formatMoney } from "../lib/format";
import styles from "../pages/pages.module.css";
import { EmptyState } from "./EmptyState";
import { LateChip } from "./LateChip";
import { StagePill } from "./StagePill";
import ui from "./ui.module.css";

/** The deals linked to a contact or an organization. */
export function DealList({ deals }: { deals: Deal[] }) {
  return (
    <section className={ui.panel} aria-label="Deals">
      <h2 className={ui.panelTitle}>
        Deals <span className={`${ui.panelNote} ${ui.mono}`}>{deals.length}</span>
      </h2>
      {deals.length === 0 && <EmptyState small text="No deals yet." />}
      <ul className={styles.list}>
        {deals.map((deal) => (
          <li key={deal.id} className={styles.row}>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            <span className={ui.mono}>{formatMoney(deal.value)}</span>
            <div className={styles.rowDetails}>
              <StagePill stage={deal.stage} />
              {deal.close_date && <span className={ui.mono}>{formatDate(deal.close_date)}</span>}
              <LateChip days={deal.days_late} plain />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
