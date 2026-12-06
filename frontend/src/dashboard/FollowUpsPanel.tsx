import { Tabs } from "radix-ui";
import { Link } from "react-router";
import { toast } from "sonner";
import { useSaveActivity } from "../api/queries";
import type { DashboardFigures, TimelineEntry } from "../api/types";
import { ACTIVITY_ICONS } from "../components/activityIcon";
import { EmptyState } from "../components/EmptyState";
import ui from "../components/ui.module.css";
import { formatShortDate } from "../lib/format";
import styles from "./dashboard.module.css";

function EntryLink({ entry }: { entry: TimelineEntry }) {
  if (entry.deal) return <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>;
  return entry.contact && <Link to={`/contacts/${entry.contact.id}`}>{entry.contact.name}</Link>;
}

function FollowUp({ entry, today }: { entry: TimelineEntry; today: string }) {
  const save = useSaveActivity();
  const late = entry.follow_up_days_late;
  return (
    <li className={styles.followUp}>
      <input
        type="checkbox"
        className={ui.checkbox}
        aria-label={`Mark done: ${entry.description}`}
        // It leaves the list once the dashboard has been fetched again.
        checked={save.isPending || save.isSuccess}
        disabled={save.isPending || save.isSuccess}
        onChange={() =>
          save.mutate(
            { id: entry.id, values: { follow_up_done: true } },
            { onError: (error) => toast.error(error.message) },
          )
        }
      />
      <div>
        <p>{entry.description}</p>
        <EntryLink entry={entry} />
      </div>
      <span className={late ? `${styles.when} ${styles.overdue}` : styles.when}>
        {late ? `${late}d late` : entry.follow_up_date === today ? "Today" : formatShortDate(entry.follow_up_date!)}
      </span>
    </li>
  );
}

function Recent({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ul>
      {entries.map((entry) => {
        const { Icon, name } = ACTIVITY_ICONS[entry.type];
        const isMove = entry.type === "stage_change";
        return (
          <li key={`${isMove ? "stage" : "activity"}-${entry.id}`} className={styles.recent}>
            <Icon size={14} role="img" aria-label={name} className={isMove ? styles.moved : undefined} />
            <p title={entry.description}>
              <span>{entry.description}</span> · <EntryLink entry={entry} />
            </p>
            <time dateTime={entry.at}>{formatShortDate(entry.at)}</time>
          </li>
        );
      })}
    </ul>
  );
}

export function FollowUpsPanel({ figures }: { figures: DashboardFigures }) {
  const { overdue, due_soon: dueSoon } = figures.follow_ups;
  const recent = figures.recent_activity;
  return (
    <section className={ui.panel} aria-label="Follow-ups and recent activity">
      <Tabs.Root defaultValue="follow-ups">
        <Tabs.List className={`${ui.segments} ${ui.onPanel} ${styles.tabs}`}>
          <Tabs.Trigger value="follow-ups" className={ui.segment}>
            Follow-ups · {overdue.length + dueSoon.length}
          </Tabs.Trigger>
          <Tabs.Trigger value="recent" className={ui.segment}>
            Recent activity
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="follow-ups">
          {overdue.length > 0 && (
            <>
              <h3 className={`${styles.group} ${styles.lower}`}>Overdue</h3>
              <ul aria-label="Overdue">
                {overdue.map((entry) => (
                  <FollowUp key={entry.id} entry={entry} today={figures.today} />
                ))}
              </ul>
            </>
          )}
          <h3 className={`${styles.group} ${ui.muted}`}>Next 14 days</h3>
          {dueSoon.length === 0 && <EmptyState small text="No follow-ups due in the next 14 days." />}
          <ul aria-label="Next 14 days">
            {dueSoon.map((entry) => (
              <FollowUp key={entry.id} entry={entry} today={figures.today} />
            ))}
          </ul>
          {recent.length > 0 && (
            <>
              <h3 className={`${styles.group} ${ui.muted}`}>Latest</h3>
              <Recent entries={recent.slice(0, 2)} />
            </>
          )}
        </Tabs.Content>
        <Tabs.Content value="recent">
          {recent.length === 0 ? <EmptyState small text="No activity yet." /> : <Recent entries={recent} />}
        </Tabs.Content>
      </Tabs.Root>
    </section>
  );
}
