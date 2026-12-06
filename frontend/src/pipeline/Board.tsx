import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { keys, useMoveDeal } from "../api/queries";
import type { Deal, StageKey } from "../api/types";
import { column, moveDeal, placeInColumn, totals } from "../lib/boardTotals";
import { announceStageChange } from "../lib/stageMessage";
import { findStage, useMeta } from "../lib/stages";
import { Column } from "./Column";
import { CardContent, cardElementId } from "./DealCard";
import { detectCollision, nextPlace } from "./geometry";
import styles from "./pipeline.module.css";

/** The ids of the cards shown in each column, top to bottom. */
type Layout = Record<StageKey, number[]>;

/** A droppable is a card, or a column by its stage. */
function stageOf(id: number | string, layout: Layout): StageKey | undefined {
  if (typeof id === "string") return id as StageKey;
  return (Object.keys(layout) as StageKey[]).find((key) => layout[key].includes(id));
}

interface Props {
  deals: Deal[];
  /** Whether the search shows a deal. */
  isShown: (deal: Deal) => boolean;
  onAdd: (stage: StageKey) => void;
}

export function Board({ deals, isShown, onAdd }: Props) {
  const meta = useMeta();
  const { stages } = meta;
  const client = useQueryClient();
  const byId = new Map(deals.map((deal) => [deal.id, deal]));

  const saved = Object.fromEntries(
    stages.map(({ key }) => [key, column(deals, key).filter(isShown).map((deal) => deal.id)]),
  ) as Layout;
  // While a card is dragged, the layout with the card where it would land.
  const [drag, setDrag] = useState<{ id: number; layout: Layout }>();
  const layout = drag?.layout ?? saved;

  const move = useMoveDeal({
    onMoved: (deal) => announceStageChange(deal, stages),
    onFailed: (error) => toast.error(`The card went back to where it was. ${error.message}`),
  });

  const sensors = useSensors(
    // A few pixels, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: nextPlace,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  /** Moves the gap into another column as soon as the card is over it. */
  function dragOver({ active, over }: DragOverEvent) {
    if (!drag) return;
    const id = active.id as number;
    // Off the board, a drop changes nothing, so the gap goes back to the card's own place.
    if (!over) return setDrag({ id, layout: saved });
    const from = stageOf(id, drag.layout);
    const to = stageOf(over.id, drag.layout);
    if (!from || !to || from === to) return;
    const target = drag.layout[to];
    const overIndex = target.indexOf(over.id as number);
    const card = active.rect.current.translated;
    const isBelow = card !== null && card.top + card.height / 2 > over.rect.top + over.rect.height / 2;
    const index = overIndex < 0 ? target.length : overIndex + (isBelow ? 1 : 0);
    setDrag({
      id,
      layout: {
        ...drag.layout,
        [from]: drag.layout[from].filter((other) => other !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      },
    });
  }

  /** Changing column makes a new element for the card, so someone using the keyboard would lose their place. */
  function finish({ active, activatorEvent }: DragEndEvent) {
    setDrag(undefined);
    if (activatorEvent instanceof KeyboardEvent) {
      requestAnimationFrame(() => document.getElementById(cardElementId(active.id as number))?.focus());
    }
  }

  function dragEnd(event: DragEndEvent) {
    const { active, over } = event;
    finish(event);
    if (!over || !drag) return;
    const id = active.id as number;
    const stage = stageOf(id, drag.layout);
    const deal = byId.get(id);
    if (!stage || !deal) return;
    const shown = drag.layout[stage];
    const overIndex = shown.indexOf(over.id as number);
    const landed = overIndex < 0 ? shown : arrayMove(shown, shown.indexOf(id), overIndex);
    if (stage === deal.stage && landed.every((other, index) => other === saved[stage][index])) return;

    const index = placeInColumn(deals, id, stage, landed);
    // Show the move now, and save it in the background.
    void client.cancelQueries({ queryKey: keys.list("deals"), exact: true });
    client.setQueryData(keys.list("deals"), moveDeal(deals, id, stage, index, meta));
    move.mutate({ id, stage, index, before: deals });
  }

  const nameOf = (id: number | string) =>
    typeof id === "string" ? findStage(stages, id as StageKey).name : (byId.get(id)?.name ?? "");
  const placeOf = (id: number | string, overId?: number | string) => {
    const stage = overId === undefined ? undefined : stageOf(overId, layout);
    return stage ? `${nameOf(id)} is over ${findStage(stages, stage).name}.` : `${nameOf(id)} isn't over a column.`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => placeOf(active.id, over?.id),
    onDragEnd: ({ active }) => `${nameOf(active.id)} was dropped.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} went back to where it was.`,
  };

  const lifted = drag && byId.get(drag.id);
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Enter to open the deal. Press the space bar to pick it up, the arrow keys to move it, the space bar to drop it, and Escape to put it back.",
        },
      }}
      onDragStart={({ active }) => setDrag({ id: active.id as number, layout: saved })}
      onDragOver={dragOver}
      onDragEnd={dragEnd}
      onDragCancel={finish}
    >
      <div className={styles.board}>
        {stages.map((stage) => (
          <Column
            key={stage.key}
            stage={stage}
            deals={layout[stage.key].flatMap((id) => byId.get(id) ?? [])}
            totals={totals(column(deals, stage.key))}
            onAdd={() => onAdd(stage.key)}
          />
        ))}
      </div>
      <DragOverlay>
        {lifted && (
          <div className={`${styles.card} ${styles.lifted}`}>
            <CardContent deal={lifted} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
