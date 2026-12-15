import type { IconName } from "@/ui";
import type { Tone } from "@/theme/palette";

/** One AuditLog document (src/model/audit-log-model.js) as GET /api/admin/audit-logs returns it */
export interface AuditLog {
  _id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  description: string;
  status: "success" | "failure" | "warning";
  severity: "info" | "warning" | "critical";
  actor?: { name?: string; role?: string; email?: string; ip?: string; userAgent?: string };
  method?: string;
  endpoint?: string;
  statusCode?: number;
  changes?: { before?: unknown; after?: unknown };
  createdAt: string;
}

export interface AuditSummary {
  total: number;
  success: number;
  failure: number;
  warning: number;
  critical: number;
}

export interface AuditReply {
  success?: boolean;
  logs?: AuditLog[];
  summary?: AuditSummary;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
  message?: string;
}

export interface Retention {
  days: number;
  cutoffDate: string;
  totalLogs: number;
  expiredLogs: number;
  activeLogs: number;
}

export interface RetentionReply {
  success?: boolean;
  retention?: Retention;
  message?: string;
}

/** The filters the website sends: free-text action and resource, status, severity and a date range ("YYYY-MM-DD") */
export interface AuditFilters {
  action: string;
  resource: string;
  status: string;
  severity: string;
  from: string;
  to: string;
}

export const EMPTY_FILTERS: AuditFilters = { action: "", resource: "", status: "", severity: "", from: "", to: "" };

export const STATUS_LOOK: Record<string, { tone: Tone; icon: IconName }> = {
  success: { tone: "success", icon: "check-circle" },
  failure: { tone: "danger", icon: "x-circle" },
  warning: { tone: "warning", icon: "alert-triangle" },
};

export const SEVERITY_LOOK: Record<string, { tone: Tone; icon?: IconName }> = {
  info: { tone: "info", icon: "info" },
  warning: { tone: "warning" },
  critical: { tone: "danger", icon: "alert-triangle" },
};

export function hasChanges(log: AuditLog): boolean {
  return !!(log.changes?.before || log.changes?.after);
}
