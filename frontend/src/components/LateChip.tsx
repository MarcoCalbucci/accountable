import { CircleAlert } from "lucide-react";
import { formatLate } from "../lib/format";
import ui from "./ui.module.css";

/** "Late · 5 days", or nothing when the deal isn't late. Plain text on cards, a chip elsewhere. */
export function LateChip({ days, plain }: { days: number; plain?: boolean }) {
  if (days <= 0) return null;
  return (
    <span className={plain ? ui.late : ui.lateChip}>
      <CircleAlert size={13} aria-hidden />
      {formatLate(days)}
    </span>
  );
}
