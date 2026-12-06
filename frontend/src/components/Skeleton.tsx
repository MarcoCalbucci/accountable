import styles from "./Skeleton.module.css";

/** A pale block in the place of something that's loading. */
export function Skeleton({ height, width }: { height: number; width?: number | string }) {
  return <div className={styles.block} style={{ height, width }} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className={styles.page} role="status" aria-label="Loading">
      <Skeleton height={38} width={240} />
      <Skeleton height={76} />
      <Skeleton height={480} />
    </div>
  );
}
