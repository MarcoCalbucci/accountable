// The shapes the backend sends and takes. They match backend/accountable/schemas.py.
// Dates are "2026-12-06". Times carry the app's own offset: "2026-12-06T14:30:00+01:00".

export type StageKey = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type RecordKind = "organization" | "contact" | "deal";
export type Area = "organizations" | "contacts" | "deals";

export interface Stage {
  key: StageKey;
  name: string;
  probability: number;
  open: boolean;
}

export interface Meta {
  today: string;
  now: string;
  stages: Stage[];
}

export interface OrganizationInput {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface Organization extends OrganizationInput {
  id: number;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
  won_value: number;
}

export interface ContactInput {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export interface Contact extends ContactInput {
  id: number;
  organization_name: string | null;
}

export interface ContactList {
  items: Contact[];
  counts: Record<"all" | ContactStatus, number>;
}

export interface DealInput {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: StageKey;
  value: number;
  probability: number;
  close_date: string | null;
}

export interface Deal extends DealInput {
  id: number;
  organization_name: string | null;
  main_contact_name: string | null;
  set_by_hand: boolean;
  expected_revenue: number;
  days_late: number;
  /** Won or lost in the last six months, the window the board and the charts cover. */
  recently_closed: boolean;
  position: number;
}

export interface DealChanged extends Deal {
  stage_changed: boolean;
  new_customer: string | null;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  deals: Deal[];
}

export interface ActivityInput {
  type: ActivityType;
  description: string;
  contact_id: number | null;
  deal_id: number | null;
  /** In the app's time zone, with no offset. Left out, it's now. */
  occurred_at?: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
}

export interface RecordLink {
  id: number;
  name: string;
}

export interface TimelineEntry {
  id: number;
  type: ActivityType | "stage_change";
  description: string;
  at: string;
  contact: RecordLink | null;
  deal: RecordLink | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  follow_up_days_late: number;
}

export interface DeleteEffect {
  name: string;
  kept: { contacts: number; deals: number; activities: number };
  deleted: { activities: number; stage_changes: number };
}

export interface MonthTotal {
  month: string;
  revenue: number;
  won: number;
  lost: number;
}

export interface FunnelStep {
  stage: StageKey;
  count: number;
  value: number;
  share: number | null;
}

export interface OpenPipeline {
  count: number;
  value: number;
  expected_revenue: number;
  late_count: number;
  late_value: number;
  stages: { stage: StageKey; count: number; value: number; share: number }[];
}

export interface DashboardFigures {
  today: string;
  won_this_month: number;
  change_from_last_month: number;
  won_value: number;
  won_count: number;
  lost_count: number;
  open_pipeline: OpenPipeline;
  months: MonthTotal[];
  funnel: FunnelStep[];
  recent_activity: TimelineEntry[];
  follow_ups: { overdue: TimelineEntry[]; due_soon: TimelineEntry[] };
}
