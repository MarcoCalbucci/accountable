import type { StageKey } from "../api/types";
import { STAGE_COLORS, useStage } from "../lib/stages";
import ui from "./ui.module.css";

export function StagePill({ stage }: { stage: StageKey }) {
  const colors = STAGE_COLORS[stage];
  return (
    <span className={ui.pill} style={{ background: colors.pill, color: colors.text }}>
      {useStage(stage).name}
    </span>
  );
}
