import type { ContactStatus } from "../api/types";
import { STATUSES } from "../lib/stages";
import ui from "./ui.module.css";

export function StatusPill({ status }: { status: ContactStatus }) {
  const { name, color } = STATUSES.find((item) => item.key === status)!;
  return (
    <span className={ui.pill} style={{ background: color }}>
      {name}
    </span>
  );
}
