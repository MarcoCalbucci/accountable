import { Tooltip } from "radix-ui";
import { Outlet } from "react-router";
import { useMetaQuery } from "../api/queries";
import { MetaContext } from "../lib/stages";
import { Rail } from "./Rail";
import { ServerBanner } from "./ServerBanner";
import styles from "./Shell.module.css";
import { PageSkeleton } from "./Skeleton";

export function Shell() {
  const meta = useMetaQuery().data;
  return (
    <div className={styles.shell}>
      <Rail />
      <main className={styles.main}>
        <ServerBanner />
        {meta ? (
          <MetaContext value={meta}>
            <Tooltip.Provider delayDuration={150}>
              <Outlet />
            </Tooltip.Provider>
          </MetaContext>
        ) : (
          <PageSkeleton />
        )}
      </main>
    </div>
  );
}
