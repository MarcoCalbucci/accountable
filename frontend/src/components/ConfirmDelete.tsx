import { AlertDialog } from "radix-ui";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { AREAS, useDeleteActivity, useDeletePreview, useDeleteRecord } from "../api/queries";
import type { DeleteEffect, RecordKind } from "../api/types";
import { count } from "../lib/format";
import styles from "./Dialog.module.css";
import ui from "./ui.module.css";
import { useReturnFocus } from "./useReturnFocus";

/** What a delete does to the records linked to this one, in plain words, with the real counts. */
export function describeDelete(kind: RecordKind, { kept, deleted }: DeleteEffect): string {
  const activities = (n: number) => count(n, "activity", "activities");
  const sentences: string[] = [];
  if (kind === "organization") {
    const linked = [kept.contacts && count(kept.contacts, "contact"), kept.deals && count(kept.deals, "deal")];
    const parts = linked.filter(Boolean);
    if (parts.length) sentences.push(`Its ${parts.join(" and ")} will be kept, with no organization.`);
  }
  if (kind === "contact") {
    if (kept.deals) sentences.push(`Their ${count(kept.deals, "deal")} will be kept, with no main contact.`);
    if (deleted.activities) sentences.push(`Their ${activities(deleted.activities)} will be deleted.`);
    if (kept.activities) sentences.push(`${activities(kept.activities)} also linked to a deal will be kept.`);
  }
  if (kind === "deal") {
    const subject = deleted.activities ? `Its ${activities(deleted.activities)} and its stage history` : "Its stage history";
    sentences.push(`${subject} will be deleted.`);
    if (kept.activities) sentences.push(`${activities(kept.activities)} also linked to a contact will be kept.`);
  }
  return [...sentences, "This can't be undone."].join(" ");
}

interface ConfirmProps {
  title: string;
  action: string;
  ready: boolean;
  error: Error | null;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}

function Confirm({ title, action, ready, error, onConfirm, onClose, children }: ConfirmProps) {
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content className={`${styles.dialog} ${styles.small}`} onCloseAutoFocus={returnFocus}>
          <div className={styles.head}>
            <AlertDialog.Title>{title}</AlertDialog.Title>
          </div>
          <AlertDialog.Description className={styles.message}>{children}</AlertDialog.Description>
          {error && (
            <p className={styles.error} role="alert">
              {error.message}
            </p>
          )}
          <div className={styles.actions}>
            <AlertDialog.Cancel className={ui.filled}>Cancel</AlertDialog.Cancel>
            <button type="button" className={ui.danger} disabled={!ready} onClick={onConfirm}>
              {action}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

interface Props {
  kind: RecordKind;
  id: number;
  name: string;
  onClose: () => void;
  /** Called once it's gone, such as to leave its page. */
  onDeleted?: () => void;
}

export function ConfirmDelete({ kind, id, name, onClose, onDeleted }: Props) {
  const preview = useDeletePreview(AREAS[kind], id);
  const remove = useDeleteRecord(AREAS[kind], id, () => {
    toast(`${name} deleted.`);
    onClose();
    onDeleted?.();
  });
  return (
    <Confirm
      title={`Delete ${name}?`}
      action={`Delete ${kind}`}
      ready={preview.isSuccess && !preview.isFetching && !remove.isPending}
      error={preview.error ?? remove.error}
      onConfirm={() => remove.mutate()}
      onClose={onClose}
    >
      {preview.data ? describeDelete(kind, preview.data) : "Checking what's linked to it."}
    </Confirm>
  );
}

export function ConfirmDeleteActivity({ id, onClose }: { id: number; onClose: () => void }) {
  const remove = useDeleteActivity();
  return (
    <Confirm
      title="Delete this activity?"
      action="Delete activity"
      ready={!remove.isPending}
      error={remove.error}
      onConfirm={() =>
        remove.mutate(id, {
          onSuccess: () => {
            toast("Activity deleted.");
            onClose();
          },
        })
      }
      onClose={onClose}
    >
      This can't be undone.
    </Confirm>
  );
}
