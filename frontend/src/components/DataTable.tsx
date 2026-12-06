import {
  type PaginationState,
  type SortingState,
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { count } from "../lib/format";
import styles from "./DataTable.module.css";
import { EmptyState } from "./EmptyState";
import { NewButton, PageHeader, SearchBox } from "./PageHeader";
import { Skeleton } from "./Skeleton";
import ui from "./ui.module.css";

const PAGE_SIZE = 25;
const FIRST_PAGE: PaginationState = { pageIndex: 0, pageSize: PAGE_SIZE };

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
});

export interface Column<Row> {
  id: string;
  header: string;
  /** The text shown, which the search looks through. */
  text: (row: Row) => string;
  /** What to sort by, when it isn't the text. Rows with nothing go last, either way round. */
  sortBy?: (row: Row) => string | number | null;
  /** How to show it, when it isn't plain text. */
  cell?: (row: Row) => ReactNode;
  right?: boolean;
}

interface Props<Row> {
  title: string;
  /** "contact", in the count and the button. */
  noun: string;
  /** The rows, or undefined while they load. */
  rows: Row[] | undefined;
  /** How many there are before a filter of the page's own, such as a contact's status. */
  total?: number;
  /** Keep these at module level, so they stay the same between renders. */
  columns: Column<Row>[];
  startSortedBy: string;
  /** The address of a row's own page. */
  href: (row: Row) => string;
  /** Filters of the page's own, beside the search. */
  filters?: ReactNode;
  onNew: () => void;
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
}

function compare(a: string | number, b: string | number): number {
  return typeof a === "number" && typeof b === "number"
    ? a - b
    : String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

/** The first column is the row's name, and links to its page. */
export function DataTable<Row extends { id: number; name: string }>(props: Props<Row>) {
  const { title, noun, rows, columns, href, onNew, onEdit, onDelete } = props;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const [sorting, setSorting] = useState<SortingState>([{ id: props.startSortedBy, desc: false }]);
  const [pagination, setPagination] = useState(FIRST_PAGE);

  const definitions = useMemo(() => {
    const helper = createColumnHelper<typeof features, Row>();
    return helper.columns(columns.map((column) =>
      helper.accessor(
        (row) => {
          const value = (column.sortBy ?? column.text)(row);
          return value === null || value === "" ? undefined : value;
        },
        {
          id: column.id,
          sortUndefined: "last",
          sortDescFirst: false,
          sortFn: (a, b, id) => compare(a.getValue(id), b.getValue(id)),
        },
      ),
    ));
  }, [columns]);

  const data = useMemo(() => rows ?? [], [rows]);
  const table = useTable({
    features,
    columns: definitions,
    data,
    state: { sorting, pagination, globalFilter: search.trim().toLowerCase() },
    onSortingChange: (change) => {
      setSorting(change);
      setPagination(FIRST_PAGE);
    },
    onPaginationChange: setPagination,
    getRowId: (row) => String(row.id),
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false, // Editing a row on page 2 shouldn't go back to page 1.
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, id, text: string) =>
      columns.find((column) => column.id === id)!.text(row.original).toLowerCase().includes(text),
  });

  function changeSearch(text: string) {
    // Kept in the address, so the back button and a refresh don't lose it.
    setParams(
      (current) => {
        if (text) current.set("q", text);
        else current.delete("q");
        return current;
      },
      { replace: true },
    );
    setPagination(FIRST_PAGE);
  }

  const found = table.getFilteredRowModel().rows.length;
  const total = props.total ?? data.length;
  const pageCount = Math.max(Math.ceil(found / PAGE_SIZE), 1);
  // A delete or a filter can leave the page past the end.
  if (rows && pagination.pageIndex >= pageCount) setPagination({ ...FIRST_PAGE, pageIndex: pageCount - 1 });

  const all = count(total, noun);
  return (
    <>
      <PageHeader title={title} chip={rows && (found === total ? all : `${found} of ${all}`)}>
        {props.filters}
        <SearchBox label={`Search ${noun}s`} value={search} onChange={changeSearch} />
        <NewButton label={`New ${noun}`} onClick={onNew} />
      </PageHeader>
      {!rows && <Skeleton height={560} />}
      {rows && (
        <div className={styles.panel}>
          {found === 0 ? (
            <EmptyState text={emptyText(noun, total, search.trim())} />
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  {columns.map((column) => {
                    const header = table.getColumn(column.id)!;
                    const direction = header.getIsSorted();
                    const Arrow = direction === "desc" ? ArrowDown : ArrowUp;
                    return (
                      <th
                        key={column.id}
                        className={column.right ? styles.right : undefined}
                        aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : "none"}
                      >
                        <button
                          type="button"
                          className={direction ? `${styles.sort} ${styles.sorted}` : styles.sort}
                          onClick={() => header.toggleSorting()}
                        >
                          {column.header}
                          {direction && <Arrow size={13} aria-hidden />}
                        </button>
                      </th>
                    );
                  })}
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {table.getRowModel().rows.map(({ id, original: row }) => (
                  <tr key={id} onClick={() => navigate(href(row))}>
                    {columns.map((column, index) => (
                      <td key={column.id} className={column.right ? styles.right : undefined}>
                        {index === 0 ? (
                          <Link className={styles.name} to={href(row)} onClick={(event) => event.stopPropagation()}>
                            {row.name}
                          </Link>
                        ) : (
                          (column.cell ?? column.text)(row)
                        )}
                      </td>
                    ))}
                    <td className={styles.rowActions} onClick={(event) => event.stopPropagation()}>
                      <button
                        type="button"
                        className={ui.iconButton}
                        aria-label={`Edit ${row.name}`}
                        onClick={() => onEdit(row)}
                      >
                        <Pencil size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={ui.iconButton}
                        aria-label={`Delete ${row.name}`}
                        onClick={() => onDelete(row)}
                      >
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pageCount > 1 && (
            <div className={styles.pages}>
              <span>
                Page {pagination.pageIndex + 1} of {pageCount}
              </span>
              <button
                type="button"
                className={ui.filled}
                disabled={pagination.pageIndex === 0}
                onClick={() => table.previousPage()}
              >
                Previous
              </button>
              <button
                type="button"
                className={ui.filled}
                disabled={pagination.pageIndex === pageCount - 1}
                onClick={() => table.nextPage()}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function emptyText(noun: string, total: number, search: string): string {
  if (total === 0) return `No ${noun}s yet. Add the first one.`;
  return search ? `No ${noun}s match '${search}'.` : `No ${noun}s here.`;
}
