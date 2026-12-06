import { useState } from "react";
import { useDeals } from "../api/queries";
import type { Deal, StageKey } from "../api/types";
import { NewButton, PageHeader, SearchBox } from "../components/PageHeader";
import { Skeleton } from "../components/Skeleton";
import ui from "../components/ui.module.css";
import { DealForm } from "../forms/DealForm";
import { column, openTotals } from "../lib/boardTotals";
import { count, formatMoney } from "../lib/format";
import { useMeta } from "../lib/stages";
import { Board } from "../pipeline/Board";
import styles from "../pipeline/pipeline.module.css";

export function Pipeline() {
  const { stages } = useMeta();
  const { data: deals } = useDeals();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<StageKey>();
  const totals = openTotals(deals ?? []);

  const text = search.trim().toLowerCase();
  const isShown = (deal: Deal) =>
    [deal.name, deal.organization_name, deal.main_contact_name].some((name) => name?.toLowerCase().includes(text));
  const onBoard = stages.flatMap((stage) => column(deals ?? [], stage.key));

  return (
    <>
      <PageHeader title="Pipeline" chip={deals && count(totals.count, "open deal")}>
        <SearchBox label="Search deals" value={search} onChange={setSearch} />
        <NewButton label="New deal" onClick={() => setAdding("new")} />
      </PageHeader>
      {!deals && <Skeleton height={640} />}
      {deals && (
        <>
          <div className={`${ui.panel} ${styles.summary}`}>
            <dl>
              <div>
                <dt className={ui.label}>Open pipeline</dt>
                <dd data-testid="open-value">{formatMoney(totals.value)}</dd>
              </div>
              <div>
                <dt className={ui.label}>Expected revenue</dt>
                <dd data-testid="open-expected">{formatMoney(totals.expected)}</dd>
              </div>
              <div>
                <dt className={ui.label}>Late deals</dt>
                <dd className={totals.late ? styles.alert : undefined} data-testid="open-late">
                  {totals.late}
                </dd>
              </div>
            </dl>
            {text && (
              <div className={styles.filtered} role="status">
                Showing {onBoard.filter(isShown).length} of {count(onBoard.length, "deal")}. Totals include all of them.
              </div>
            )}
          </div>
          <Board deals={deals} isShown={isShown} onAdd={setAdding} />
        </>
      )}
      {adding && <DealForm stage={adding} onClose={() => setAdding(undefined)} />}
    </>
  );
}
