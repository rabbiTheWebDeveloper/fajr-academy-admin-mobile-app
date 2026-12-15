/**
 * Support ticket records as GET /api/support formats them (website src/app/api/support/route.js),
 * plus the labels and filters of src/app/(dashboard)/support/page.tsx.
 */
import type { Tone } from "@/theme/palette";

export interface TicketAttachment {
  _id?: string;
  title?: string;
  url?: string;
}

export interface TicketMessage {
  _id?: string;
  sender?: string;
  senderModel?: string;
  senderName?: string;
  content: string;
  sentAt?: string;
  attachments?: TicketAttachment[];
}

export interface SupportTicket {
  id: string;
  ticketId: string;
  subject: string;
  student: string;
  raisedByName?: string;
  raisedByEmail?: string;
  raisedByModel?: string;
  category: string;
  /** "Open" | "In Progress" | "Resolved" | "Closed" | "On Hold" */
  status: string;
  priority: string;
  createdAt: string;
  description?: string;
  notes: string;
  messages: TicketMessage[];
  assignedTo?: string;
  assignedToName?: string;
  assignedToUser?: { id: string; fullName: string; email: string; role: string } | null;
  resolutionNote?: string;
  feedback?: { rating?: number | null; comment?: string; submittedAt?: string | null } | null;
}

export interface SupportAssignee {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

export interface SupportReply {
  success: boolean;
  tickets: SupportTicket[];
  assignableUsers: SupportAssignee[];
}

/** PATCH /api/support and POST /api/support/reply answer with the raw ticket document */
export interface RawTicketReply {
  success: boolean;
  ticket: {
    assignedTo?: { _id?: string; fullName?: string; email?: string; role?: string } | string | null;
    assignedToName?: string;
    messages?: TicketMessage[];
  };
}

export const STATUS_FILTERS = [
  { value: "all", label: "All Statuses" },
  { value: "open", label: "Open" },
  { value: "in-progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
  { value: "on-hold", label: "On Hold" },
];

export const CATEGORY_FILTERS = [
  { value: "all", label: "All Categories" },
  { value: "academic", label: "Academic & Curriculum" },
  { value: "billing", label: "Salary & Billing" },
  { value: "technical", label: "Technical & IT" },
  { value: "administrative", label: "Administrative & HR" },
  { value: "general", label: "General" },
];

/** The status names the detail's "Update status" picker sends (the server lower-cases them) */
export const STATUS_CHOICES = ["Open", "In Progress", "Resolved", "Closed", "On Hold"];

/** "resolved" -> "Resolved", as the website shows a status right after changing it */
export function displayStatus(status: string): string {
  const map: Record<string, string> = { open: "Open", "in-progress": "In Progress", "in progress": "In Progress", resolved: "Resolved", closed: "Closed", "on-hold": "On Hold", "on hold": "On Hold" };
  return map[status.toLowerCase()] || status;
}

export function statusTone(status: string): Tone {
  switch (status) {
    case "Open":
      return "primary";
    case "In Progress":
      return "warning";
    case "Resolved":
      return "success";
    case "Closed":
      return "neutral";
    default:
      return "danger";
  }
}

export function isFinal(status: string): boolean {
  return status === "Resolved" || status === "Closed";
}
