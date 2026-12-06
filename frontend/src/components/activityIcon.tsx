import { ArrowRight, FileText, Mail, Phone } from "lucide-react";
import type { TimelineEntry } from "../api/types";

export const ACTIVITY_ICONS: Record<TimelineEntry["type"], { Icon: typeof Mail; name: string }> = {
  note: { Icon: FileText, name: "Note" },
  call: { Icon: Phone, name: "Call" },
  email: { Icon: Mail, name: "Email" },
  stage_change: { Icon: ArrowRight, name: "Stage change" },
};
