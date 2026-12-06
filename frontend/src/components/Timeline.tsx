import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AREAS, useSaveActivity, useTimeline } from "../api/queries";
import type { RecordKind, TimelineEntry } from "../api/types";
import { ActivityForm } from "../forms/ActivityForm";
import { count, formatDate, formatDateTime } from "../lib/format";
import { ACTIVITY_ICONS } from "./activityIcon";
import { ConfirmDeleteActivity } from "./ConfirmDelete";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";
import styles from "./Timeline.module.css";
import ui from "./ui.module.css";

interface Props {
  /** Whose timeline it is. Entries don't repeat a link to the page they're on. */
  kind: RecordKind;
  id: number;
}

/** Activities and stage changes, newest first. An organization's is read-only. */
export function Timeline({ kind, id }: Props) {
  const { data: entries } = useTimeline(AREAS[kind], id);
  const [editing, setEditing] = useState<TimelineEntry>();
  const [deleting, setDeleting] = useState<TimelineEntry>();
  const readOnly = kind === "organization";

  return (
    <section className={ui.panel} aria-label="Timeline">
      <h2 className={ui.panelTitle}>Timeline</h2>
      {!entries && <Skeleton height={200} />}
      {entries?.length === 0 && (
        <EmptyState small text={readOnly ? "No activity yet." : "No activity yet. Log the first one above."} />
      )}
      <ul className={styles.entries}>
        {entries?.map((entry) => {
          const { Icon, name } = ACTIVITY_ICONS[entry.type];
          const isActivity = entry.type !== "stage_change";
          return (
            <li key={`${entry.type === "stage_change" ? "stage" : "activity"}-${entry.id}`} className={styles.entry}>
              <span className={isActivity ? styles.icon : `${styles.icon} ${styles.move}`}>
                <Icon size={15} role="img" aria-label={name} />
              </span>
              <div className={styles.body}>
                <p className={styles.description}>{entry.description}</p>
                <div className={styles.details}>
                  <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                  {entry.deal && kind !== "deal" && (
                    <span>
                      on deal: <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
                    </span>
                  )}
                  {entry.contact && !(kind === "contact" && entry.contact.id === id) && (
                    <span>
                      with: <Link to={`/contacts/${entry.contact.id}`}>{entry.contact.name}</Link>
                    </span>
                  )}
                </div>
                {entry.follow_up_date && <FollowUp entry={entry} readOnly={readOnly} />}
              </div>
              {isActivity && !readOnly && (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger className={ui.iconButton} aria-label={`Actions for ${entry.description}`}>
                    <Ellipsis size={16} aria-hidden />
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content className={styles.menu} align="end">
                      <DropdownMenu.Item className={styles.menuItem} onSelect={() => setEditing(entry)}>
                        <Pencil size={14} aria-hidden /> Edit
                      </DropdownMenu.Item>
                      <DropdownMenu.Item className={styles.menuItem} onSelect={() => setDeleting(entry)}>
                        <Trash2 size={14} aria-hidden /> Delete
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
            </li>
          );
        })}
      </ul>
      {editing && <ActivityForm activity={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <ConfirmDeleteActivity id={deleting.id} onClose={() => setDeleting(undefined)} />}
    </section>
  );
}

function FollowUp({ entry, readOnly }: { entry: TimelineEntry; readOnly: boolean }) {
  const save = useSaveActivity();
  const late = entry.follow_up_days_late;
  const tone = entry.follow_up_done ? styles.done : late ? styles.overdue : "";
  const text = `Follow-up ${formatDate(entry.follow_up_date!)}`;
  const note = entry.follow_up_done ? " · Done" : late ? ` · Overdue by ${count(late, "day")}` : "";
  return (
    <label className={`${styles.followUp} ${tone}`}>
      {!readOnly && (
        <input
          type="checkbox"
          className={ui.checkbox}
          aria-label={`Follow-up done: ${entry.description}`}
          checked={save.isPending ? !entry.follow_up_done : entry.follow_up_done}
          disabled={save.isPending}
          onChange={(event) =>
            save.mutate(
              { id: entry.id, values: { follow_up_done: event.target.checked } },
              { onError: (error) => toast.error(error.message) },
            )
          }
        />
      )}
      {text}
      {note}
    </label>
  );
}
