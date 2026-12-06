import { useMemo, useState } from "react";
import { useContacts } from "../api/queries";
import type { Contact, ContactStatus } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { type Column, DataTable } from "../components/DataTable";
import { StatusPill } from "../components/StatusPill";
import ui from "../components/ui.module.css";
import { ContactForm } from "../forms/ContactForm";
import { STATUSES } from "../lib/stages";

const statusIndex = (row: Contact) => STATUSES.findIndex((status) => status.key === row.status);

const COLUMNS: Column<Contact>[] = [
  { id: "name", header: "Name", text: (row) => row.name },
  {
    id: "status",
    header: "Status",
    text: (row) => STATUSES[statusIndex(row)].name,
    sortBy: statusIndex,
    cell: (row) => <StatusPill status={row.status} />,
  },
  { id: "organization", header: "Organization", text: (row) => row.organization_name ?? "" },
  { id: "job_title", header: "Job title", text: (row) => row.job_title ?? "" },
  { id: "email", header: "Email", text: (row) => row.email ?? "" },
  { id: "phone", header: "Phone", text: (row) => row.phone ?? "", right: true },
];

const FILTERS: { key: "all" | ContactStatus; name: string }[] = [{ key: "all", name: "All" }, ...STATUSES];

export function Contacts() {
  const { data } = useContacts();
  const [status, setStatus] = useState<"all" | ContactStatus>("all");
  const [editing, setEditing] = useState<Contact | "new">();
  const [deleting, setDeleting] = useState<Contact>();
  const rows = useMemo(
    () => data?.items.filter((contact) => status === "all" || contact.status === status),
    [data, status],
  );
  return (
    <>
      <DataTable
        title="Contacts"
        noun="contact"
        rows={rows}
        total={data?.counts.all}
        columns={COLUMNS}
        startSortedBy="name"
        href={(row) => `/contacts/${row.id}`}
        filters={
          <div className={ui.segments} role="group" aria-label="Filter by status">
            {FILTERS.map(({ key, name }) => (
              <button
                key={key}
                type="button"
                className={ui.segment}
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
              >
                {name} <span className={ui.mono}>{data?.counts[key]}</span>
              </button>
            ))}
          </div>
        }
        onNew={() => setEditing("new")}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {deleting && <ConfirmDelete kind="contact" {...deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
