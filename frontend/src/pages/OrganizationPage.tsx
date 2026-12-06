import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useOrganization } from "../api/queries";
import type { OrganizationDetail } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealList } from "../components/DealList";
import { EmptyState } from "../components/EmptyState";
import { Fact, Loaded, RecordHeader, WithId } from "../components/RecordPage";
import { StatusPill } from "../components/StatusPill";
import { Timeline } from "../components/Timeline";
import ui from "../components/ui.module.css";
import { WebsiteLink } from "../components/WebsiteLink";
import { OrganizationForm } from "../forms/OrganizationForm";
import { formatMoney } from "../lib/format";
import styles from "./pages.module.css";

export function OrganizationPage() {
  return <WithId>{(id) => <LoadOrganization key={id} id={id} />}</WithId>;
}

function LoadOrganization({ id }: { id: number }) {
  return <Loaded query={useOrganization(id)}>{(data) => <Content organization={data} />}</Loaded>;
}

function Content({ organization }: { organization: OrganizationDetail }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const close = () => setDialog(undefined);
  const { id, name, contacts, deals } = organization;
  return (
    <>
      <RecordHeader title={name} onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />
      <dl className={`${ui.panel} ${styles.facts}`}>
        <Fact label="Open pipeline" className={styles.figure}>
          {formatMoney(organization.open_value)}
        </Fact>
        <Fact label="Won to date" className={styles.figure}>
          {formatMoney(organization.won_value)}
        </Fact>
        <Fact label="Industry">{organization.industry}</Fact>
        <Fact label="Website">{organization.website && <WebsiteLink website={organization.website} />}</Fact>
        {organization.notes && (
          <div className={styles.notes}>
            <dt className={ui.label}>Notes</dt>
            <dd>{organization.notes}</dd>
          </div>
        )}
      </dl>
      <div className={styles.columns}>
        <Timeline kind="organization" id={id} />
        <div className={styles.stack}>
          <section className={ui.panel} aria-label="Contacts">
            <h2 className={ui.panelTitle}>
              Contacts <span className={`${ui.panelNote} ${ui.mono}`}>{contacts.length}</span>
            </h2>
            {contacts.length === 0 && <EmptyState small text="No contacts yet." />}
            <ul className={styles.list}>
              {contacts.map((contact) => (
                <li key={contact.id} className={styles.row}>
                  <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                  <StatusPill status={contact.status} />
                  <div className={styles.rowDetails}>
                    <span>{contact.job_title}</span>
                    <span>{contact.email}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <DealList deals={deals} />
        </div>
      </div>
      {dialog === "edit" && <OrganizationForm organization={organization} onClose={close} />}
      {dialog === "delete" && (
        <ConfirmDelete
          kind="organization"
          id={id}
          name={name}
          onClose={close}
          onDeleted={() => navigate("/organizations", { replace: true })}
        />
      )}
    </>
  );
}
