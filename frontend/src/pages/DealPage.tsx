import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useDeal, useSaveDeal } from "../api/queries";
import type { Deal, StageKey } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { LateChip } from "../components/LateChip";
import { LogActivity } from "../components/LogActivity";
import { Fact, Loaded, RecordHeader, WithId } from "../components/RecordPage";
import { StagePill } from "../components/StagePill";
import { Timeline } from "../components/Timeline";
import ui from "../components/ui.module.css";
import { DealForm } from "../forms/DealForm";
import { formatDate, formatMoney, formatPercent } from "../lib/format";
import { announceStageChange } from "../lib/stageMessage";
import { STAGE_COLORS, useMeta } from "../lib/stages";
import styles from "./pages.module.css";

export function DealPage() {
  return <WithId>{(id) => <LoadDeal key={id} id={id} />}</WithId>;
}

function LoadDeal({ id }: { id: number }) {
  return <Loaded query={useDeal(id)}>{(data) => <Content deal={data} />}</Loaded>;
}

function StageBar({ deal }: { deal: Deal }) {
  const { stages } = useMeta();
  const save = useSaveDeal();
  const moveTo = (stage: StageKey) =>
    save.mutate(
      { id: deal.id, values: { stage } },
      {
        onSuccess: (saved) => announceStageChange(saved, stages),
        onError: (error) => toast.error(error.message),
      },
    );
  return (
    <div className={`${ui.panel} ${styles.stages}`}>
      <div className={styles.steps} role="group" aria-label="Stage">
        {stages.map(({ key, name }) => {
          const current = key === deal.stage;
          const colors = STAGE_COLORS[key];
          return (
            <button
              key={key}
              type="button"
              className={styles.step}
              style={current ? { background: colors.pill, color: colors.text } : undefined}
              aria-current={current ? "step" : undefined}
              disabled={save.isPending}
              onClick={() => !current && moveTo(key)}
            >
              {name}
            </button>
          );
        })}
      </div>
      {deal.stage !== "won" && (
        <button type="button" className={ui.primary} disabled={save.isPending} onClick={() => moveTo("won")}>
          Mark won
        </button>
      )}
      {deal.stage !== "lost" && (
        <button type="button" className={ui.filled} disabled={save.isPending} onClick={() => moveTo("lost")}>
          Mark lost
        </button>
      )}
    </div>
  );
}

function Content({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { stages } = useMeta();
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const close = () => setDialog(undefined);
  const isOpen = stages.find((stage) => stage.key === deal.stage)?.open;
  return (
    <>
      <RecordHeader
        title={deal.name}
        badges={
          <>
            <StagePill stage={deal.stage} />
            <LateChip days={deal.days_late} />
          </>
        }
        onEdit={() => setDialog("edit")}
        onDelete={() => setDialog("delete")}
      />
      <StageBar deal={deal} />
      <div className={styles.columns}>
        <div className={styles.stack}>
          <LogActivity dealId={deal.id} />
          <Timeline kind="deal" id={deal.id} />
        </div>
        <dl className={`${ui.panel} ${styles.stack}`} aria-label="Details">
          <Fact label="Value" className={styles.figure}>
            {formatMoney(deal.value)}
          </Fact>
          <Fact label="Probability">
            <span className={ui.mono}>{formatPercent(deal.probability)}</span>
            {deal.set_by_hand && <span className={ui.byHand}> · Set by hand</span>}
          </Fact>
          <Fact label="Expected revenue" className={ui.mono}>
            {formatMoney(deal.expected_revenue)}
          </Fact>
          <Fact label={isOpen ? "Expected close date" : "Close date"} className={ui.mono}>
            {deal.close_date && formatDate(deal.close_date)}
          </Fact>
          <Fact label="Organization">
            {deal.organization_id && (
              <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
            )}
          </Fact>
          <Fact label="Main contact">
            {deal.main_contact_id && <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>}
          </Fact>
        </dl>
      </div>
      {dialog === "edit" && <DealForm deal={deal} onClose={close} />}
      {dialog === "delete" && (
        <ConfirmDelete
          kind="deal"
          id={deal.id}
          name={deal.name}
          onClose={close}
          onDeleted={() => navigate("/deals", { replace: true })}
        />
      )}
    </>
  );
}
