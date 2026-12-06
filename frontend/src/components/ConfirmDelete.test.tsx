import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { DeleteEffect, RecordKind } from "../api/types";
import { mockApi, renderWithApp } from "../test/helpers";
import { ConfirmDelete, describeDelete } from "./ConfirmDelete";

const effect = (kept: Partial<DeleteEffect["kept"]>, deleted: Partial<DeleteEffect["deleted"]> = {}): DeleteEffect => ({
  name: "X",
  kept: { contacts: 0, deals: 0, activities: 0, ...kept },
  deleted: { activities: 0, stage_changes: 0, ...deleted },
});

test.each<[RecordKind, DeleteEffect, string]>([
  ["organization", effect({ contacts: 4, deals: 3 }), "Its 4 contacts and 3 deals will be kept, with no organization. "],
  ["organization", effect({ contacts: 1 }), "Its 1 contact will be kept, with no organization. "],
  ["organization", effect({}), ""],
  [
    "contact",
    effect({ deals: 2 }, { activities: 6 }),
    "Their 2 deals will be kept, with no main contact. Their 6 activities will be deleted. ",
  ],
  [
    "contact",
    effect({ activities: 1 }, { activities: 1 }),
    "Their 1 activity will be deleted. 1 activity also linked to a deal will be kept. ",
  ],
  ["deal", effect({}, { activities: 5, stage_changes: 2 }), "Its 5 activities and its stage history will be deleted. "],
  [
    "deal",
    effect({ activities: 2 }, { stage_changes: 1 }),
    "Its stage history will be deleted. 2 activities also linked to a contact will be kept. ",
  ],
])("%s: says what happens to linked records", (kind, preview, expected) => {
  expect(describeDelete(kind, preview)).toBe(`${expected}This can't be undone.`);
});

test("asks first, then deletes", async () => {
  const fetch = mockApi({
    "GET /api/organizations/7/delete-preview": () => ({ body: effect({ contacts: 4, deals: 3 }) }),
    "DELETE /api/organizations/7": () => ({ body: effect({}) }),
  });
  const onDeleted = vi.fn();
  renderWithApp(<ConfirmDelete kind="organization" id={7} name="Northwind" onClose={() => {}} onDeleted={onDeleted} />);
  expect(screen.getByRole("heading", { name: "Delete Northwind?" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  await screen.findByText(/Its 4 contacts and 3 deals will be kept/);
  expect(fetch).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  await waitFor(() => expect(onDeleted).toHaveBeenCalled());
});
