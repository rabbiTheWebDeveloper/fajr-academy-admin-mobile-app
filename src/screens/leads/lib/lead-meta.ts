// How each status and source looks, and the small rules the lead page applies when it draws a lead.
// Mirrors STATUS_CONFIG / SOURCE_CONFIG / latestActivity / getTrialBadge in the website's lead/page.tsx.
import type { SessionUser } from "@/api/session";
import { academyDateKey, formatDate, formatDateTime as appDateTime } from "@/lib/format";
import { LEAD_STATUS_LABELS, type LeadSource, type LeadStatus } from "@/screens/leads/lib/lead-config";
import type { Lead } from "@/screens/leads/lib/types";
import type { Tone } from "@/theme/palette";
import type { IconName } from "@/ui";

export const STATUS_META: Record<LeadStatus, { label: string; icon: IconName; tone: Tone; description: string }> = {
  "new lead": { label: "New Lead", icon: "zap", tone: "info", description: "Fresh inquiry captured, awaiting initial screening" },
  processing: { label: "Processing", icon: "activity", tone: "primary", description: "Active in-pipeline evaluation and document review" },
  trial: { label: "Trial", icon: "calendar", tone: "violet", description: "Free trial class scheduled or undergoing trial" },
  "follow up": { label: "Follow Up", icon: "clock", tone: "warning", description: "Requires callback, answers to inquiries, or fee discussion" },
  important: { label: "Important", icon: "star", tone: "danger", description: "Hot prospect with high conversion probability" },
  "admission done": { label: "Admission Done", icon: "check-circle", tone: "success", description: "Successfully enrolled and converted to student" },
  rejected: { label: "Rejected", icon: "x-circle", tone: "danger", description: "Ineligible or declined participation requirements" },
  cancelled: { label: "Cancelled", icon: "slash", tone: "warning", description: "Cancelled request or discontinued trial class" },
  "not interested": { label: "Not Interested", icon: "x", tone: "neutral", description: "Prospect explicitly declined or requested removal" },
  other: { label: "Other", icon: "more-vertical", tone: "neutral", description: "Miscellaneous or unclassified lead status" },
};

export const TAB_KEYS: (LeadStatus | "all")[] = ["all", "new lead", "processing", "trial", "follow up", "important", "admission done", "rejected", "cancelled", "not interested", "other"];

export const SOURCE_TONE: Record<LeadSource, Tone> = {
  whatsapp: "success",
  facebook: "primary",
  website: "violet",
  other: "neutral",
};

/** The name a dialog or message uses for a lead: its name, or its number when it has none */
export const leadTitle = (lead: Pick<Lead, "clientName" | "clientNumber">) => lead.clientName || lead.clientNumber;

/** One line describing the newest thing in a lead's history, for the list */
export function latestActivity(lead: Lead): string {
  const entry = lead.followUps?.[lead.followUps.length - 1];
  if (!entry) return "";
  if (entry.type === "applied_again") return "Applied again";
  if (entry.type === "status_change") return `Status: ${entry.toStatus ? (LEAD_STATUS_LABELS[entry.toStatus] ?? "changed") : "changed"}`;
  if (entry.type === "assigned") return entry.note;
  return entry.note || "Follow-up logged";
}

/** Whether a trial class is today, already past, or still to come (by the academy's calendar) */
export function trialBadge(dateStr?: string | null): { text: string; tone: Tone } | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  if (academyDateKey(target) === academyDateKey(now)) return { text: "Today", tone: "success" };
  if (target < now) return { text: "Overdue", tone: "danger" };
  return { text: "Upcoming", tone: "violet" };
}

/** Only admins and super admins may delete leads (the server refuses everyone else) */
export function canDeleteLeads(user: SessionUser | null): boolean {
  const role = (user?.role || "").toLowerCase().trim();
  return role === "admin" || role === "super-admin" || role === "super admin" || role === "superadmin" || Boolean(user?.permissions?.includes("*"));
}

// ── Date wording (the website's src/lib/lead-format.ts, in academy time) ─────

export const formatDateTime = (value?: string | Date | null) => appDateTime(value ?? null);

export function formatRelativeTime(value?: string | Date | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const diffMin = Math.floor((Date.now() - date.getTime()) / 60_000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);

  if (diffDays > 30) return formatDate(date, "dayMonth");
  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHour > 0) return `${diffHour}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return "Just now";
}
