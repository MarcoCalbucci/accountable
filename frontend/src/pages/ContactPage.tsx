import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useContact } from "../api/queries";
import type { ContactDetail } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealList } from "../components/DealList";
import { LogActivity } from "../components/LogActivity";
import { Fact, Loaded, RecordHeader, WithId } from "../components/RecordPage";
import { StatusPill } from "../components/StatusPill";
import { Timeline } from "../components/Timeline";
import ui from "../components/ui.module.css";
import { ContactForm } from "../forms/ContactForm";
import styles from "./pages.module.css";

export function ContactPage() {
  return <WithId>{(id) => <LoadContact key={id} id={id} />}</WithId>;
}

function LoadContact({ id }: { id: number }) {
  return <Loaded query={useContact(id)}>{(data) => <Content contact={data} />}</Loaded>;
}

function Content({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const close = () => setDialog(undefined);
  const { id, name, email, deals } = contact;
  return (
    <>
      <RecordHeader
        title={name}
        badges={<StatusPill status={contact.status} />}
        onEdit={() => setDialog("edit")}
        onDelete={() => setDialog("delete")}
      />
      <dl className={`${ui.panel} ${styles.facts}`}>
        <Fact label="Job title">{contact.job_title}</Fact>
        <Fact label="Organization">
          {contact.organization_id && (
            <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
          )}
        </Fact>
        <Fact label="Email">{email && <a href={`mailto:${email}`}>{email}</a>}</Fact>
        <Fact label="Phone" className={ui.mono}>
          {contact.phone}
        </Fact>
      </dl>
      <div className={styles.columns}>
        <div className={styles.stack}>
          <LogActivity contactId={id} deals={deals} />
          <Timeline kind="contact" id={id} />
        </div>
        <DealList deals={deals} />
      </div>
      {dialog === "edit" && <ContactForm contact={contact} onClose={close} />}
      {dialog === "delete" && (
        <ConfirmDelete
          kind="contact"
          id={id}
          name={name}
          onClose={close}
          onDeleted={() => navigate("/contacts", { replace: true })}
        />
      )}
    </>
  );
}
