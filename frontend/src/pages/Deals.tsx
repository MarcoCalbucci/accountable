import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { useDeals } from "../api/queries";
import type { Deal, Stage } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { type Column, DataTable } from "../components/DataTable";
import { LateChip } from "../components/LateChip";
import { Probability } from "../components/Probability";
import { StagePill } from "../components/StagePill";
import ui from "../components/ui.module.css";
import { DealForm } from "../forms/DealForm";
import { formatDate, formatLate, formatMoney, formatPercent } from "../lib/format";
import { findStage, useMeta } from "../lib/stages";
import styles from "./pages.module.css";

const makeColumns = (stages: Stage[]): Column<Deal>[] => [
  { id: "name", header: "Name", text: (row) => row.name },
  { id: "organization", header: "Organization", text: (row) => row.organization_name ?? "" },
  { id: "main_contact", header: "Main contact", text: (row) => row.main_contact_name ?? "" },
  {
    id: "stage",
    header: "Stage",
    text: (row) => findStage(stages, row.stage).name,
    sortBy: (row) => stages.findIndex((stage) => stage.key === row.stage),
    cell: (row) => <StagePill stage={row.stage} />,
  },
  { id: "value", header: "Value", text: (row) => formatMoney(row.value), sortBy: (row) => row.value, right: true },
  {
    id: "probability",
    header: "Probability",
    text: (row) => formatPercent(row.probability),
    sortBy: (row) => row.probability,
    cell: (row) => <Probability value={row.probability} setByHand={row.set_by_hand} />,
    right: true,
  },
  {
    id: "expected_revenue",
    header: "Expected revenue",
    text: (row) => formatMoney(row.expected_revenue),
    sortBy: (row) => row.expected_revenue,
    right: true,
  },
  {
    id: "close_date",
    header: "Close date",
    text: (row) =>
      [row.days_late > 0 && formatLate(row.days_late), row.close_date && formatDate(row.close_date)]
        .filter(Boolean)
        .join(" "),
    sortBy: (row) => row.close_date,
    cell: (row) => (
      <span className={styles.closeDate}>
        <LateChip days={row.days_late} />
        {row.close_date && formatDate(row.close_date)}
      </span>
    ),
    right: true,
  },
];

/** The lists that the dashboard and the pipeline link to, as in /deals?show=late. */
const FILTERS = new Map<string | null, { name: string; matches: (deal: Deal) => boolean }>([
  ["late", { name: "Late", matches: (deal) => deal.days_late > 0 }],
  ["won", { name: "Won", matches: (deal) => deal.stage === "won" }],
  ["lost", { name: "Lost", matches: (deal) => deal.stage === "lost" }],
]);

export function Deals() {
  const { stages } = useMeta();
  const { data } = useDeals();
  const columns = useMemo(() => makeColumns(stages), [stages]);
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.get(params.get("show"));
  const rows = useMemo(() => (filter ? data?.filter(filter.matches) : data), [data, filter]);
  const showAll = () =>
    setParams((current) => {
      current.delete("show");
      return current;
    });
  const [editing, setEditing] = useState<Deal | "new">();
  const [deleting, setDeleting] = useState<Deal>();
  return (
    <>
      <DataTable
        title="Deals"
        noun="deal"
        rows={rows}
        total={data?.length}
        columns={columns}
        startSortedBy="close_date"
        href={(row) => `/deals/${row.id}`}
        filters={
          filter && (
            <button type="button" className={ui.quiet} aria-label={`${filter.name} only. Show all deals`} onClick={showAll}>
              {filter.name} only <X size={15} aria-hidden />
            </button>
          )
        }
        onNew={() => setEditing("new")}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <ConfirmDelete kind="deal" {...deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
