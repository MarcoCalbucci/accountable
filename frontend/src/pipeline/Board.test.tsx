import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { Pipeline } from "../pages/Pipeline";
import { makeDeal, mockApi, renderWithApp } from "../test/helpers";

// jsdom has no layout to drag over, so the test says where the card was dropped. The end-to-end
// tests do the real dragging.
interface Handlers {
  onDragStart: (event: DragStartEvent) => void;
  onDragOver: (event: unknown) => void;
  onDragEnd: (event: DragEndEvent) => void;
}
let handlers: Handlers;
vi.mock("@dnd-kit/core", async (load) => ({
  ...(await load<typeof import("@dnd-kit/core")>()),
  DndContext: (props: Handlers & { children: ReactNode }) => {
    handlers = props;
    return props.children;
  },
  DragOverlay: () => null,
}));

const DEALS = [
  makeDeal({ id: 1, name: "Renewal", value: 1000 }),
  makeDeal({ id: 2, name: "Pilot", value: 400, stage: "proposal", probability: 50 }),
];

async function drop(id: number, stage: string) {
  const active = { id, rect: { current: { translated: null } } };
  const over = { id: stage, rect: { top: 0, height: 0 } };
  act(() => handlers.onDragStart({ active } as unknown as DragStartEvent));
  act(() => handlers.onDragOver({ active, over }));
  await act(async () => handlers.onDragEnd({ active, over } as unknown as DragEndEvent));
}

const inColumn = (name: string) => within(screen.getByRole("region", { name }));

test("a move shows in the totals at once, and goes back when the save fails", async () => {
  let fail = () => {};
  mockApi({
    "GET /api/deals": () => ({ body: DEALS }),
    "POST /api/deals/1/move": () =>
      new Promise((resolve) => {
        fail = () => resolve({ status: 500, body: { detail: "The disk is full." } });
      }),
  });
  renderWithApp(<Pipeline />);
  await screen.findByText("Renewal");
  expect(screen.getByTestId("open-expected")).toHaveTextContent("$300");

  await drop(1, "proposal");
  expect(inColumn("Proposal").getByText("Renewal")).toBeInTheDocument();
  expect(inColumn("Proposal").getByTestId("column-value")).toHaveTextContent("$1,400");
  expect(inColumn("Proposal").getByText("Expected $700")).toBeInTheDocument();
  expect(inColumn("New").getByTestId("column-value")).toHaveTextContent("$0");
  expect(screen.getByTestId("open-expected")).toHaveTextContent("$700");

  await waitFor(() => {
    fail();
    expect(inColumn("New").getByText("Renewal")).toBeInTheDocument();
  });
  expect(screen.getByTestId("open-expected")).toHaveTextContent("$300");
  expect(await screen.findByText("The card went back to where it was. The disk is full.")).toBeInTheDocument();
});

test("winning a deal says what happened", async () => {
  const won = makeDeal({
    id: 1,
    name: "Renewal",
    stage: "won",
    probability: 100,
    close_date: "2026-12-06",
    recently_closed: true,
  });
  let saved = false;
  mockApi({
    "GET /api/deals": () => ({ body: saved ? [won, DEALS[1]] : DEALS }),
    "POST /api/deals/1/move": () => {
      saved = true;
      return { body: { ...won, stage_changed: true, new_customer: "Jane Park" } };
    },
  });
  renderWithApp(<Pipeline />);
  await screen.findByText("Renewal");
  await drop(1, "won");
  expect(screen.getByTestId("open-value")).toHaveTextContent("$400");
  expect(
    await screen.findByText("Renewal won. Close date set to Dec 6, 2026. Jane Park is now a customer."),
  ).toBeInTheDocument();
});
