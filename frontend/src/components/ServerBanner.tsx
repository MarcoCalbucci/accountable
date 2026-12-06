import { CircleAlert } from "lucide-react";
import { useReachable } from "../api/client";
import styles from "./Shell.module.css";

export function ServerBanner() {
  if (useReachable()) return null;
  return (
    <div className={styles.banner} role="alert">
      <CircleAlert size={18} aria-hidden />
      Can't reach Accountable. Check that it's still running, then refresh.
    </div>
  );
}
