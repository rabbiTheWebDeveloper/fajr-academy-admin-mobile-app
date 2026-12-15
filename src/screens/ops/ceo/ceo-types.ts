/** CEO request records and labels, as in the website's src/app/(dashboard)/ceo-requests/page.tsx and /api/admin/ceo-requests */
import type { IconName } from "@/ui";
import type { Tone } from "@/theme/palette";

export type CeoStatus = "pending" | "seen" | "in-review" | "responded" | "closed";

export interface CeoRequest {
  _id: string;
  requestId: string;
  type: "meeting_request" | "problem_report" | string;
  subject: string;
  message: string;
  teacherId?: { _id: string; avatar?: string | null } | string | null;
  teacherName: string;
  teacherEmail: string;
  teacherPhone: string;
  teacherDesignation: string;
  status: CeoStatus | string;
  adminResponse?: string;
  respondedBy?: string;
  respondedAt?: string;
  seenAt?: string;
  createdAt: string;
}

export type CeoStats = Record<CeoStatus, number>;

export interface CeoListReply {
  success: boolean;
  requests: CeoRequest[];
  total: number;
  page: number;
  totalPages: number;
  stats: CeoStats;
  typeStats: { meeting_request: number; problem_report: number };
}

export interface CeoRequestReply {
  success: boolean;
  request: CeoRequest;
}

export const STATUS_OPTIONS: CeoStatus[] = ["pending", "seen", "in-review", "responded", "closed"];

export const STATUS_META: Record<CeoStatus, { label: string; tone: Tone; icon: IconName }> = {
  pending: { label: "Pending", tone: "warning", icon: "clock" },
  seen: { label: "Seen", tone: "info", icon: "eye" },
  "in-review": { label: "In Review", tone: "violet", icon: "loader" },
  responded: { label: "Responded", tone: "success", icon: "check-circle" },
  closed: { label: "Closed", tone: "neutral", icon: "x" },
};

export function statusMeta(status: string) {
  return STATUS_META[status as CeoStatus] ?? STATUS_META.pending;
}

export function typeMeta(type: string): { label: string; tone: Tone; icon: IconName } {
  return type === "meeting_request" ? { label: "Meeting", tone: "primary", icon: "calendar" } : { label: "Problem", tone: "warning", icon: "alert-triangle" };
}

/** The teacher's photo, when the request carries the populated teacher with an avatar */
export function teacherAvatar(request: CeoRequest): string | null {
  return request.teacherId && typeof request.teacherId === "object" ? request.teacherId.avatar || null : null;
}

/** The only roles /api/admin/ceo-requests serves (GET, PATCH and DELETE check this list, not module permissions) */
export const ANSWERING_ROLES: readonly string[] = ["admin", "super-admin", "manager"];

export const DENIED_MESSAGE ="The server refused this. CEO requests open only for admin, super-admin and manager accounts; if you are one of those, sign in again.";
