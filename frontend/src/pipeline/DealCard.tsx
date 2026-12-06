import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router";
import type { Deal } from "../api/types";
import { LateChip } from "../components/LateChip";
import { Probability } from "../components/Probability";
import { formatMoney, formatShortDate } from "../lib/format";
import { useStage } from "../lib/stages";
import styles from "./pipeline.module.css";

/** What's on a card. Won and lost deals show less. */
export function CardContent({ deal }: { deal: Deal }) {
  const { open } = useStage(deal.stage);
  return (
    <>
      <div className={styles.name} title={deal.name}>
        {deal.name}
      </div>
      {open && <div className={styles.organization}>{deal.organization_name}</div>}
      <div className={styles.figures}>
        <span>{formatMoney(deal.value)}</span>
        {open && <Probability value={deal.probability} setByHand={deal.set_by_hand} />}
        <span>{deal.close_date && formatShortDate(deal.close_date)}</span>
      </div>
      {deal.days_late > 0 && (
        <div className={styles.cardLate}>
          <LateChip days={deal.days_late} plain />
        </div>
      )}
    </>
  );
}

export const cardElementId = (id: number) => `deal-card-${id}`;

/** A card on the board: drag it, or pick it up with the space bar. A click or Enter opens the deal. */
export function DealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id });
  const open = () => navigate(`/deals/${deal.id}`);
  return (
    <div
      ref={setNodeRef}
      id={cardElementId(deal.id)}
      className={isDragging ? `${styles.card} ${styles.gap}` : styles.card}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isDragging) open();
        else listeners?.onKeyDown?.(event);
      }}
    >
      <CardContent deal={deal} />
    </div>
  );
}
