import type { OpenPipeline } from "../api/types";
import { Tip } from "../components/Tip";
import { count, formatMoney, formatPercent } from "../lib/format";
import { STAGE_COLORS, findStage, useMeta } from "../lib/stages";
import styles from "./dashboard.module.css";

/** The open pipeline's value as one bar, split by stage. */
export function PipelineSplit({ stages }: { stages: OpenPipeline["stages"] }) {
  const meta = useMeta();
  const nameOf = (stage: OpenPipeline["stages"][number]) => findStage(meta.stages, stage.stage).name;
  return (
    <>
      <div className={styles.split} aria-hidden>
        {stages
          .filter((stage) => stage.value > 0)
          .map((stage) => (
            <Tip
              key={stage.stage}
              text={
                <>
                  {nameOf(stage)} · <b>{formatMoney(stage.value)}</b> in {count(stage.count, "deal")}
                </>
              }
            >
              <div style={{ flex: stage.value, background: STAGE_COLORS[stage.stage].fill }} />
            </Tip>
          ))}
      </div>
      <div className={styles.splitLabels}>
        {stages.map((stage) => (
          <span key={stage.stage}>
            <i style={{ background: STAGE_COLORS[stage.stage].fill }} />
            {nameOf(stage)} {formatPercent(stage.share)}
          </span>
        ))}
      </div>
    </>
  );
}
