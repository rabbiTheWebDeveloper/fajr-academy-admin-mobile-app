// Copied unchanged from the website's src/lib/lead-config.ts. Keep the two in step.
// Single source of truth for lead vocabulary. Imported by the Lead model, the API routes and the lead
// page, so a new status or source only has to be added here.

export const LEAD_STATUSES = [
  "new lead",
  "processing",
  "trial",
  "follow up",
  "important",
  "admission done",
  "rejected",
  "cancelled",
  "not interested",
  "other",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["whatsapp", "facebook", "website", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_SOURCE_META: Record<LeadSource, { label: string; emoji: string }> = {
  whatsapp: { label: "WhatsApp", emoji: "💬" },
  facebook: { label: "Facebook", emoji: "🌐" },
  website: { label: "Website", emoji: "🖥️" },
  other: { label: "Other", emoji: "📁" },
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  "new lead": "New Lead",
  processing: "Processing",
  trial: "Trial",
  "follow up": "Follow Up",
  important: "Important",
  "admission done": "Admission Done",
  rejected: "Rejected",
  cancelled: "Cancelled",
  "not interested": "Not Interested",
  other: "Other",
};

// ── Follow-up history ─────────────────────────────────────────────────────────
// Every lead keeps a timeline. Staff add `follow_up` entries by hand; the rest are written by the system.
//   follow_up      a call / message / meeting a staff member logged
//   applied_again  the same phone number was submitted again (no new lead is created)
//   status_change  the status moved from one stage to another
//   assigned       the CRM in-charge changed
export const FOLLOW_UP_TYPES = ["follow_up", "applied_again", "status_change", "assigned"] as const;
export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];

export const FOLLOW_UP_CHANNELS = ["call", "whatsapp", "message", "meeting"] as const;
export type FollowUpChannel = (typeof FOLLOW_UP_CHANNELS)[number];

export const FOLLOW_UP_CHANNEL_LABELS: Record<FollowUpChannel, string> = {
  call: "Call",
  whatsapp: "WhatsApp",
  message: "Message",
  meeting: "Meeting",
};

/** Oldest entries fall off once a lead's history passes this, so one document never grows without bound. */
export const MAX_FOLLOW_UP_ENTRIES = 500;
export const MAX_FOLLOW_UP_NOTE = 2000;

export interface FollowUpEntry {
  _id?: string;
  type: FollowUpType;
  channel?: FollowUpChannel;
  note: string;
  fromStatus?: LeadStatus;
  toStatus?: LeadStatus;
  /** For `applied_again`: the source the repeat submission came through. */
  source?: LeadSource;
  by?: string | null;
  /** Name at the time, kept so the history still reads correctly if the user is renamed or removed. */
  byName: string;
  at: string;
}

export const isLeadStatus = (value: unknown): value is LeadStatus =>
  typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value);

export const isLeadSource = (value: unknown): value is LeadSource =>
  typeof value === "string" && (LEAD_SOURCES as readonly string[]).includes(value);

export const isFollowUpChannel = (value: unknown): value is FollowUpChannel =>
  typeof value === "string" && (FOLLOW_UP_CHANNELS as readonly string[]).includes(value);
