import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

/** What a list says when there's nothing in it, with an optional way to add the first one. */
export function EmptyState({ text, small, children }: { text: string; small?: boolean; children?: ReactNode }) {
  return (
    <div className={small ? `${styles.empty} ${styles.small}` : styles.empty}>
      <p>{text}</p>
      {children}
    </div>
  );
}
