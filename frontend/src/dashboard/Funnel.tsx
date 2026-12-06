import type { FunnelStep } from "../api/types";
import { Tip } from "../components/Tip";
import { count, formatMoney, formatPercent } from "../lib/format";
import { STAGE_COLORS, findStage, useMeta } from "../lib/stages";
import styles from "./dashboard.module.css";

const TALLEST = 220;

/** One bar a stage, from New to Won: the value of the deals that reached it. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const { stages } = useMeta();
  // Usually New's, but a deal that starts at a later stage can make another bar the tallest.
  const highest = Math.max(...steps.map((step) => step.value), 1);
  return (
    <ol className={styles.funnel} aria-label="Sales funnel">
      {steps.map((step, index) => {
        const { name } = findStage(stages, step.stage);
        const share = step.share !== null && index > 0 ? `${formatPercent(step.share)} of New` : undefined;
        return (
          <li key={step.stage} className={styles.step}>
            <div className={styles.stepValue}>{formatMoney(step.value)}</div>
            <Tip
              text={
                <>
                  {name} · <b>{formatMoney(step.value)}</b> in {count(step.count, "deal")}
                  {share && `, ${share}`}
                </>
              }
            >
              <div
                className={styles.bar}
                style={{ height: (step.value / highest) * TALLEST, background: STAGE_COLORS[step.stage].fill }}
              />
            </Tip>
            <div className={styles.stepName}>
              {name}
              <br />
              {count(step.count, "deal")}
              <br />
              {share ?? " "}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
