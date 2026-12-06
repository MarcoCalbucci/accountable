import { Pencil } from "lucide-react";
import { formatPercent } from "../lib/format";
import ui from "./ui.module.css";

/** A deal's probability, with a pencil when it isn't its stage's usual one. */
export function Probability({ value, setByHand }: { value: number; setByHand: boolean }) {
  if (!setByHand) return <span>{formatPercent(value)}</span>;
  return (
    <span className={ui.byHand} title="Set by hand">
      <Pencil size={11} role="img" aria-label="Set by hand" /> {formatPercent(value)}
    </span>
  );
}
