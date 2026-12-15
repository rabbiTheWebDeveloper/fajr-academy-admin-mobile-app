/** One row of the email log (EmailLog collection), as GET /api/admin/emails returns it */
export interface EmailLog {
  _id: string;
  to: string;
  subject: string;
  status: "success" | "failed";
  sentBy?: string;
  error?: string;
  createdAt: string;
}

/** GET /api/admin/emails?page=&limit= */
export interface EmailLogsReply {
  success: boolean;
  logs: EmailLog[];
  total: number;
  totalPages: number;
  currentPage: number;
}

/** POST /api/admin/emails (a normal send; the SMTP test only returns success + message) */
export interface EmailSendReply {
  success: boolean;
  message?: string;
  successCount?: number;
  failCount?: number;
  errors?: { email: string; error: string }[];
}

/** An inline result under a form: what the website shows in its green / red boxes */
export interface FormMessage {
  type: "success" | "error";
  text: string;
}

/** The website loads the log 15 rows at a time */
export const LOGS_PER_PAGE = 15;

/** The same loose shape check a browser's type="email" field does before the website submits */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value.trim());
}
