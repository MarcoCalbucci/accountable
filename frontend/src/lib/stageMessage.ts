import { toast } from "sonner";
import type { DealChanged, Stage } from "../api/types";
import { formatDate } from "./format";
import { findStage } from "./stages";

/** "Acme renewal won. Close date set to Dec 6, 2026. Jane Park is now a customer." */
export function describeStageChange(deal: DealChanged, stages: Stage[]): string {
  const stage = findStage(stages, deal.stage);
  if (stage.open) return `${deal.name} moved to ${stage.name}.`;
  return [
    `${deal.name} ${stage.name.toLowerCase()}.`,
    deal.close_date && `Close date set to ${formatDate(deal.close_date)}.`,
    deal.new_customer && `${deal.new_customer} is now a customer.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function announceStageChange(deal: DealChanged, stages: Stage[]) {
  if (deal.stage_changed) toast(describeStageChange(deal, stages));
}
