// Where a dragged card is on the board, for the mouse and the keyboard alike. A droppable is either
// a column, whose id is its stage, or a card, whose id is its deal's number.

import { type ClientRect, type CollisionDetection, type KeyboardCoordinateGetter, closestCenter } from "@dnd-kit/core";

type Rects = Map<string | number, ClientRect>;
type Placed = [id: string | number, rect: ClientRect];

/** The lifted card is tilted, so it starts a little above its own place. Cards are further apart than this. */
const TILT = 20;

const middle = (rect: ClientRect) => rect.left + rect.width / 2;

/** The columns, left to right. */
const columns = (rects: Rects): Placed[] =>
  [...rects].filter(([id]) => typeof id === "string").sort(([, a], [, b]) => a.left - b.left);

const columnIndexAt = (rects: Rects, x: number) =>
  columns(rects).findIndex(([, rect]) => x >= rect.left && x <= rect.right);

/** A column's cards, top to bottom. */
const cardsIn = (rects: Rects, column: ClientRect): Placed[] =>
  [...rects]
    .filter(([id, rect]) => typeof id === "number" && middle(rect) >= column.left && middle(rect) <= column.right)
    .sort(([, a], [, b]) => a.top - b.top);

/**
 * The column under the pointer, or the nearest one between two columns. None when the pointer is beside
 * or above the board. Below it there's only the window's edge, so that counts as the bottom of the column.
 */
function columnUnder(rects: Rects, { x, y }: { x: number; y: number }): Placed | undefined {
  const all = columns(rects);
  const isOnBoard = all.length > 0 && x >= all[0][1].left && x <= all[all.length - 1][1].right && y >= all[0][1].top;
  if (!isOnBoard) return undefined;
  const distance = ([, rect]: Placed) => Math.max(rect.left - x, x - rect.right, 0);
  return all.reduce((nearest, column) => (distance(column) < distance(nearest) ? column : nearest));
}

/** The nearest card in the column the dragged card is over, or the column itself when it's empty. */
export const detectCollision: CollisionDetection = (args) => {
  const rects = args.droppableRects;
  const column = args.pointerCoordinates
    ? columnUnder(rects, args.pointerCoordinates)
    : columns(rects)[columnIndexAt(rects, middle(args.collisionRect))];
  if (!column) return [];
  const ids = new Set(cardsIn(rects, column[1]).map(([id]) => id));
  const cards = args.droppableContainers.filter(({ id }) => ids.has(id));
  return cards.length > 0 ? closestCenter({ ...args, droppableContainers: cards }) : [{ id: column[0] }];
};

/** Up and down go to the next card, left and right to the next column at about the same height. */
export const nextPlace: KeyboardCoordinateGetter = (event, { context: { collisionRect, droppableRects } }) => {
  if (!event.code.startsWith("Arrow") || !collisionRect) return undefined;
  event.preventDefault();
  const all = columns(droppableRects);
  const index = columnIndexAt(droppableRects, middle(collisionRect));
  if (index < 0) return undefined;

  if (event.code === "ArrowUp" || event.code === "ArrowDown") {
    const tops = cardsIn(droppableRects, all[index][1]).map(([, rect]) => rect.top);
    const y =
      event.code === "ArrowDown"
        ? tops.find((top) => top > collisionRect.top + TILT)
        : tops.findLast((top) => top < collisionRect.top - TILT);
    return y === undefined ? undefined : { x: collisionRect.left, y };
  }

  const column = all[index + (event.code === "ArrowRight" ? 1 : -1)]?.[1];
  if (!column) return undefined;
  const distance = ([, rect]: Placed) => Math.abs(rect.top - collisionRect.top);
  const [nearest] = cardsIn(droppableRects, column).sort((a, b) => distance(a) - distance(b));
  return { x: middle(column) - collisionRect.width / 2, y: nearest ? nearest[1].top : column.top };
};
