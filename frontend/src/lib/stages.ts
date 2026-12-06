import { createContext, useContext } from "react";
import type { ContactStatus, Meta, Stage, StageKey } from "../api/types";

/** The stages and today's date, from GET /api/meta. The shell loads them before any page shows. */
export const MetaContext = createContext<Meta | null>(null);

export function useMeta(): Meta {
  const meta = useContext(MetaContext);
  if (!meta) throw new Error("useMeta needs a MetaContext above it");
  return meta;
}

export function useStage(key: StageKey): Stage {
  return findStage(useMeta().stages, key);
}

export function findStage(stages: Stage[], key: StageKey): Stage {
  const stage = stages.find((item) => item.key === key);
  if (!stage) throw new Error(`Unknown stage ${key}`);
  return stage;
}

interface StageColors {
  /** For bars and large areas. */
  fill: string;
  /** Behind small text. Negotiation's is darker, so white text can be read on it. */
  pill: string;
  text: string;
  tint: string;
}

export const STAGE_COLORS: Record<StageKey, StageColors> = {
  new: { fill: "var(--sea-green)", pill: "var(--sea-green)", text: "var(--ink)", tint: "var(--new-tint)" },
  qualified: { fill: "var(--marigold)", pill: "var(--marigold)", text: "var(--ink)", tint: "var(--qualified-tint)" },
  proposal: { fill: "var(--coral)", pill: "var(--coral)", text: "var(--ink)", tint: "var(--proposal-tint)" },
  negotiation: {
    fill: "var(--cerulean)",
    pill: "var(--cerulean-dark)",
    text: "#fff",
    tint: "var(--negotiation-tint)",
  },
  won: { fill: "var(--ink)", pill: "var(--ink)", text: "#fff", tint: "var(--won-tint)" },
  lost: { fill: "var(--lost-grey)", pill: "var(--lost-grey)", text: "var(--ink)", tint: "var(--lost-tint)" },
};

export const STATUSES: { key: ContactStatus; name: string; color: string }[] = [
  { key: "lead", name: "Lead", color: "var(--sea-mist)" },
  { key: "qualified", name: "Qualified", color: "var(--marigold)" },
  { key: "customer", name: "Customer", color: "var(--sea-green)" },
];
