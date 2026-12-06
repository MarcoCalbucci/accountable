// What the board works out by itself, so figures change the moment a card drops. The formulas are
// the backend's (services/deals.py), and its figures replace these once the move is saved.

import { differenceInCalendarDays, parseISO } from "date-fns";
import type { Deal, Meta, StageKey } from "../api/types";
import { findStage } from "./stages";

export interface Totals {
  count: number;
  value: number;
  expected: number;
  late: number;
}

/** Whole dollars, with halves going up. */
const roundPercent = (valueTimesPercent: number) => Math.floor((valueTimesPercent + 50) / 100);

export function totals(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: roundPercent(deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0)),
    late: deals.filter((deal) => deal.days_late > 0).length,
  };
}

const isOpen = (stage: StageKey) => stage !== "won" && stage !== "lost";
const byPosition = (a: Deal, b: Deal) => a.position - b.position;

/** Every deal at a stage, top to bottom. */
const wholeColumn = (deals: Deal[], stage: StageKey) => deals.filter((deal) => deal.stage === stage).sort(byPosition);

/** The deals a column shows, top to bottom. Won and Lost show the last six months. */
export const column = (deals: Deal[], stage: StageKey) =>
  wholeColumn(deals, stage).filter((deal) => isOpen(stage) || deal.recently_closed);

/** The board's own totals leave Won and Lost out. */
export const openTotals = (deals: Deal[]) => totals(deals.filter((deal) => isOpen(deal.stage)));

/**
 * Where a card goes in its whole column, given the cards shown above and below it. They differ
 * when the search, or the six months of Won and Lost, hides some: the card lands right after the
 * one shown above it.
 */
export function placeInColumn(deals: Deal[], id: number, stage: StageKey, shownIds: number[]): number {
  const others = wholeColumn(deals, stage)
    .map((deal) => deal.id)
    .filter((other) => other !== id);
  const shownIndex = shownIds.indexOf(id);
  const above = shownIds[shownIndex - 1];
  if (above !== undefined) return others.indexOf(above) + 1;
  const below = shownIds[shownIndex + 1];
  return below === undefined ? 0 : others.indexOf(below);
}

/** The deals after a move, following the backend's rules for a change of stage. */
export function moveDeal(deals: Deal[], id: number, stageKey: StageKey, index: number, meta: Meta): Deal[] {
  const deal = deals.find((item) => item.id === id);
  if (!deal) return deals;
  const stage = findStage(meta.stages, stageKey);
  const moved: Deal = { ...deal };
  if (deal.stage !== stageKey) {
    moved.stage = stageKey;
    moved.probability = stage.probability;
    moved.set_by_hand = false;
    moved.expected_revenue = roundPercent(deal.value * stage.probability);
    moved.close_date = stage.open ? deal.close_date : meta.today;
    moved.recently_closed = !stage.open;
    moved.days_late =
      stage.open && moved.close_date
        ? Math.max(differenceInCalendarDays(parseISO(meta.today), parseISO(moved.close_date)), 0)
        : 0;
  }

  const target = wholeColumn(deals, stageKey).filter((item) => item.id !== id);
  target.splice(index, 0, moved);
  const positions = new Map(target.map((item, position) => [item.id, position]));
  if (deal.stage !== stageKey) {
    wholeColumn(deals, deal.stage)
      .filter((item) => item.id !== id)
      .forEach((item, position) => positions.set(item.id, position));
  }
  return deals.map((item) => ({
    ...(item.id === id ? moved : item),
    position: positions.get(item.id) ?? item.position,
  }));
}
