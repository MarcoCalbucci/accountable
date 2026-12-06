import { useState } from "react";
import { useOrganizations } from "../api/queries";
import type { Organization } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { type Column, DataTable } from "../components/DataTable";
import { WebsiteLink } from "../components/WebsiteLink";
import { OrganizationForm } from "../forms/OrganizationForm";
import { formatMoney } from "../lib/format";

const COLUMNS: Column<Organization>[] = [
  { id: "name", header: "Name", text: (row) => row.name },
  { id: "industry", header: "Industry", text: (row) => row.industry ?? "" },
  {
    id: "website",
    header: "Website",
    text: (row) => row.website ?? "",
    cell: (row) => row.website && <WebsiteLink website={row.website} />,
  },
  {
    id: "contacts",
    header: "Contacts",
    text: (row) => String(row.contact_count),
    sortBy: (row) => row.contact_count,
    right: true,
  },
  {
    id: "open_deals",
    header: "Open deals",
    text: (row) => String(row.open_deal_count),
    sortBy: (row) => row.open_deal_count,
    right: true,
  },
  {
    id: "open_value",
    header: "Open value",
    text: (row) => formatMoney(row.open_value),
    sortBy: (row) => row.open_value,
    right: true,
  },
];

export function Organizations() {
  const { data } = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new">();
  const [deleting, setDeleting] = useState<Organization>();
  return (
    <>
      <DataTable
        title="Organizations"
        noun="organization"
        rows={data}
        columns={COLUMNS}
        startSortedBy="name"
        href={(row) => `/organizations/${row.id}`}
        onNew={() => setEditing("new")}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <OrganizationForm
          organization={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <ConfirmDelete kind="organization" {...deleting} onClose={() => setDeleting(undefined)} />
      )}
    </>
  );
}
