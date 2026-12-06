import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Link } from "react-router";
import type { Deal, Stage } from "../api/types";
import { StagePill } from "../components/StagePill";
import type { Totals } from "../lib/boardTotals";
import { formatMoney } from "../lib/format";
import { STAGE_COLORS } from "../lib/stages";
import { DealCard } from "./DealCard";
import styles from "./pipeline.module.css";

interface Props {
  stage: Stage;
  /** The cards shown, top to bottom. */
  deals: Deal[];
  /** For every deal in the column, whatever the search. */
  totals: Totals;
  onAdd: () => void;
}

export function Column({ stage, deals, totals, onAdd }: Props) {
  const { setNodeRef } = useDroppable({ id: stage.key });
  return (
    <section
      ref={setNodeRef}
      className={styles.column}
      style={{ background: STAGE_COLORS[stage.key].tint }}
      aria-label={stage.name}
    >
      <header className={styles.columnHeader}>
        <div className={styles.columnTop}>
          <StagePill stage={stage.key} />
          <span className={styles.columnCount} data-testid="column-count">
            {totals.count}
          </span>
          <button type="button" className={styles.add} aria-label={`New deal at ${stage.name}`} onClick={onAdd}>
            <Plus size={14} aria-hidden />
          </button>
        </div>
        <div className={styles.columnValue} data-testid="column-value">
          {formatMoney(totals.value)}
        </div>
        <div className={styles.columnNote}>
          {stage.open ? `Expected ${formatMoney(totals.expected)}` : "Last 6 months"}
        </div>
      </header>
      <div className={styles.cards}>
        <SortableContext items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </SortableContext>
        {!stage.open && (
          <Link className={styles.seeAll} to={`/deals?show=${stage.key}`}>
            See all in Deals
          </Link>
        )}
      </div>
    </section>
  );
}
