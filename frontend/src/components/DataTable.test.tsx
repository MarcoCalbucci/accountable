import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { renderWithApp } from "../test/helpers";
import { type Column, DataTable } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string;
  size: number | null;
}

const COLUMNS: Column<Row>[] = [
  { id: "name", header: "Name", text: (row) => row.name },
  { id: "city", header: "City", text: (row) => row.city },
  { id: "size", header: "Size", text: (row) => String(row.size ?? ""), sortBy: (row) => row.size },
];
// Company 01 to Company 40. Every fourth is in Rome, and Company 40 has no size.
const ROWS: Row[] = Array.from({ length: 40 }, (_, index) => ({
  id: index + 1,
  name: `Company ${String(index + 1).padStart(2, "0")}`,
  city: index % 4 === 0 ? "Rome" : "Oslo",
  size: index === 39 ? null : 100 - index,
}));

const onEdit = vi.fn();
const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getByRole("link").textContent);

beforeEach(() => {
  renderWithApp(
    <DataTable
      title="Companies"
      noun="thing"
      rows={ROWS}
      columns={COLUMNS}
      startSortedBy="name"
      href={(row) => `/things/${row.id}`}
      onNew={() => {}}
      onEdit={onEdit}
      onDelete={() => {}}
    />,
  );
});

test("shows 25 rows a page", async () => {
  expect(names()).toHaveLength(25);
  expect(screen.getByText("40 things")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(names()).toHaveLength(15);
  expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("searches every shown column, ignoring case, over all pages", async () => {
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.type(screen.getByRole("searchbox"), "rOmE");
  expect(screen.getByText("10 of 40 things")).toBeInTheDocument();
  expect(names()).toHaveLength(10);
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "xyz");
  expect(screen.getByText("No things match 'xyz'.")).toBeInTheDocument();
});

test("sorts both ways, with empty values last", async () => {
  const header = screen.getByRole("columnheader", { name: "Size" });
  await userEvent.click(within(header).getByRole("button"));
  expect(header).toHaveAttribute("aria-sort", "ascending");
  expect(names()[0]).toBe("Company 39");
  await userEvent.click(within(header).getByRole("button"));
  expect(header).toHaveAttribute("aria-sort", "descending");
  expect(names()[0]).toBe("Company 01");
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(names().at(-1)).toBe("Company 40");
});

test("edit and delete are labeled with the row", async () => {
  await userEvent.click(screen.getByRole("button", { name: "Edit Company 03" }));
  expect(onEdit).toHaveBeenCalledWith(ROWS[2]);
  expect(screen.getByRole("button", { name: "Delete Company 03" })).toBeInTheDocument();
});
