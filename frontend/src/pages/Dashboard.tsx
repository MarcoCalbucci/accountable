import { useState } from "react";
import { useDashboard } from "../api/queries";
import { NewButton, PageHeader } from "../components/PageHeader";
import { Skeleton } from "../components/Skeleton";
import styles from "../dashboard/dashboard.module.css";
import { FollowUpsPanel } from "../dashboard/FollowUpsPanel";
import { OpenPipelinePanel } from "../dashboard/OpenPipelinePanel";
import { RevenuePanel } from "../dashboard/RevenuePanel";
import { WonLostChart } from "../dashboard/WonLostChart";
import { DealForm } from "../forms/DealForm";
import { formatLongDate } from "../lib/format";
import { useMeta } from "../lib/stages";

export function Dashboard() {
  const { today } = useMeta();
  const { data: figures } = useDashboard();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Dashboard" chip={formatLongDate(today)}>
        <NewButton label="New deal" onClick={() => setAdding(true)} />
      </PageHeader>
      <div className={styles.page}>
        {figures ? (
          <>
            <RevenuePanel figures={figures} />
            <div className={styles.three}>
              <OpenPipelinePanel figures={figures} />
              <WonLostChart months={figures.months} />
              <FollowUpsPanel figures={figures} />
            </div>
          </>
        ) : (
          <>
            <Skeleton height={268} />
            <div className={styles.three}>
              <Skeleton height={490} />
              <Skeleton height={490} />
              <Skeleton height={490} />
            </div>
          </>
        )}
      </div>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  );
}
