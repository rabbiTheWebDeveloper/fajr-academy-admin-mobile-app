// Types, labels and small helpers shared by the Finance & Billing screen and its parts.
//
// Mirrors the website's src/lib/finance-shared.ts. The labels, shapes, filters and the collection-rate rule are
// unchanged. Three things differ because of the phone:
//   - money and dates are written out by hand (see plain-format.ts) instead of through the browser's Intl,
//   - "this month" and every date are read on the academy's (Dhaka) clock, not the device's,
//   - filterParams returns a plain object for the app's api client (the website builds a URLSearchParams).
import { academyMonthKey, formatClock, formatDate as formatAcademyDate, formatMonthKey, shiftMonthKey } from "@/lib/format";
import { groupIndian, monthKeyFromName } from "@/screens/finance/lib/plain-format";

export const PAYMENT_STATUSES = ["completed", "pending", "refunded", "failed", "cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_TYPES = ["monthly-fee", "admission-fee", "installment", "refund"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const PAYMENT_METHODS = ["cash", "mobile-banking", "bank-transfer", "credit-card", "paypal", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const STATUS_LABELS: Record<PaymentStatus, string> = {
  completed: "Completed",
  pending: "Pending",
  refunded: "Refunded",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const TYPE_LABELS: Record<PaymentType, string> = {
  "monthly-fee": "Monthly fee",
  "admission-fee": "Admission fee",
  installment: "Installment",
  refund: "Refund",
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  "mobile-banking": "Mobile banking",
  "bank-transfer": "Bank transfer",
  "credit-card": "Credit card",
  paypal: "PayPal",
  other: "Other",
};

/** "mobile-banking" -> "Mobile banking", for values the label tables do not know */
export const humanize = (value: string) => {
  const text = value.replace(/-/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "—";
};

export const typeLabel = (value?: string) => (value ? (TYPE_LABELS[value as PaymentType] ?? humanize(value)) : "—");
export const methodLabel = (value?: string) => (value ? (METHOD_LABELS[value as PaymentMethod] ?? humanize(value)) : "—");
export const statusLabel = (value?: string) => (value ? (STATUS_LABELS[value as PaymentStatus] ?? humanize(value)) : "—");

export interface PaymentStudent {
  _id: string;
  fullName?: string;
  studentId?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  course?: string | { _id: string; title?: string } | null;
  monthlyFee?: number;
  teacherInfo?: { name: string; avatar: string };
  /** The office's own reference for the student (the "ERP ID") */
  administrativeId?: string;
  monthlyDue?: number;
  status?: string;
  isActive?: boolean;
}

export interface Payment {
  _id: string;
  transactionId?: string;
  invoiceId?: string;
  mrNumber?: string;
  student?: PaymentStudent | null;
  course?: { _id: string; title?: string } | null;
  amount: number;
  type?: string;
  status: string;
  paymentMethod?: string;
  /** The named method ("FAJR Bkash") and its ID, when one was chosen */
  paymentMethodRef?: string | null;
  paymentMethodName?: string;
  /** The payer's bKash / Nagad / bank reference */
  trxId?: string;
  remarks?: string;
  /** Shared by the records of one payment that covers several months */
  batchId?: string | null;
  paymentDate?: string | null;
  paymentMethodDetails?: string;
  notes?: string;
  month?: string;
  paidAt?: string | null;
  dueDate?: string | null;
  print?: boolean;
  createdAt: string;
  updatedAt?: string;
  /** The office accounts that recorded and last changed the payment; null when no office user was involved */
  createdBy?: PaymentUser | string | null;
  lastUpdatedBy?: PaymentUser | string | null;
}

export interface PaymentUser {
  _id: string;
  fullName?: string;
  avatar?: string;
  role?: string;
}

/** A populated `createdBy` / `lastUpdatedBy`, or null when it is empty or only an ID */
export const userOf = (user: PaymentUser | string | null | undefined): PaymentUser | null => (user && typeof user === "object" ? user : null);

/** "after-sales" -> "After sales" */
export const roleLabel = (role?: string) => (role ? humanize(role) : "");

/** One office user's share of the payments recorded */
export interface CreatorRow extends CountAmount {
  userId: string;
  name: string;
  avatar: string;
  role: string;
}

/** "11 Nov 2026, 3:45 pm" */
export const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : `${formatAcademyDate(date, "short")}, ${formatClock(date).toLowerCase()}`;
};

export interface CountAmount {
  count: number;
  amount: number;
}

export interface BreakdownRow extends CountAmount {
  key: string;
}

/** What `GET /api/payments?stats=true` returns as `stats.summary` */
export interface FinanceSummary {
  statuses: Record<PaymentStatus, CountAmount>;
  total: CountAmount;
  collectedByMethod: BreakdownRow[];
  collectedByType: BreakdownRow[];
  /** Payments per office user who recorded them, most payments first */
  byCreator: CreatorRow[];
  /** Payments with no recorded creator: online, student-submitted, or older than the field */
  withoutCreator: CountAmount;
  /** The size of every tab, whichever one is open */
  segments: { all: CountAmount; "new-sales": CountAmount; "after-sales": CountAmount };
  previous: { month: string; collected: number; change: number | null } | null;
}

export interface FinanceFilters {
  /** One box: transaction / invoice / MR number, student, or teacher */
  search: string;
  /** Billing month as stored on the payment ("November 2026"); "" = every month */
  month: string;
  status: PaymentStatus | "";
  type: PaymentType | "";
  /** Created-on range, "YYYY-MM-DD" */
  startDate: string;
  endDate: string;
  /** Only payments recorded by this office user (a User ID); "" = everyone */
  createdBy: string;
  /** That user's name, only to show which one is chosen */
  createdByName: string;
  /** The tab: every payment, or only new sales / after sales */
  segment: Segment;
}

/**
 * The page's tabs. A student is a new sale in the month their account is created and after sales from the next
 * month on, measured against the billing month on screen (the current month when "All months" is chosen).
 */
export const SEGMENTS = ["", "new-sales", "after-sales"] as const;
export type Segment = (typeof SEGMENTS)[number];

export const SEGMENT_LABELS: Record<Segment, string> = { "": "All payments", "new-sales": "New Sales", "after-sales": "After Sales" };

/** One sentence saying which invoices a tab holds, for the month it is measured against */
export function segmentHint(segment: Segment, month: string): string {
  const target = month || currentMonth();
  if (segment === "new-sales") return `Invoices of students who joined in ${target}.`;
  if (segment === "after-sales") return `Invoices of students who joined before ${target}.`;
  return "";
}

/** The format billing months are stored in: "November 2026" (from a "YYYY-MM" key) */
export const monthName = (monthKey: string) => formatMonthKey(monthKey);

export const currentMonth = () => monthName(academyMonthKey());

/** "November 2026" moved by `delta` months; null when the text is not a month */
export function shiftMonth(month: string, delta: number): string | null {
  const key = monthKeyFromName(month);
  return key ? monthName(shiftMonthKey(key, delta)) : null;
}

/** Billing months to choose from, newest first: next year down to two years back, plus `include` if it lies outside */
export function monthOptions(include = ""): string[] {
  const now = academyMonthKey();
  const months: string[] = [];
  for (let i = 12; i >= -24; i--) months.push(monthName(shiftMonthKey(now, i)));
  if (include && !months.includes(include)) months.unshift(include);
  return months;
}

export const EMPTY_FILTERS: FinanceFilters = { search: "", month: "", status: "", type: "", startDate: "", endDate: "", createdBy: "", createdByName: "", segment: "" };

export const defaultFilters = (): FinanceFilters => ({ ...EMPTY_FILTERS, month: currentMonth() });

/**
 * Query parameters shared by the list, the summary and the export. The summary compares the statuses and the users
 * who recorded the payments, so it is asked for without those two filters (`forSummary`).
 */
export function filterParams(filters: FinanceFilters, { forSummary = false } = {}): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.search) params.search = filters.search;
  if (filters.month) params.month = filters.month;
  if (filters.segment) params.segment = filters.segment;
  if (!forSummary && filters.status) params.status = filters.status;
  if (!forSummary && filters.createdBy) params.createdBy = filters.createdBy;
  if (filters.type) params.type = filters.type;
  if (filters.startDate) params.startDate = filters.startDate;
  if (filters.endDate) params.endDate = filters.endDate;
  return params;
}

/** "৳1,25,000" (lakh grouping, as in Accounts and the salary reports) */
export const formatTaka = (amount: number | undefined | null) => {
  const value = Number(amount) || 0;
  return `${value < 0 ? "-" : ""}৳${groupIndian(value, 2)}`;
};

/** "11 Nov 2026" */
export const formatDate = (value?: string | null) => (value ? formatAcademyDate(value, "short") : "—");

/** Share of what was billed (collected + still pending) that has been collected, 0–100 */
export const collectionRate = (summary: FinanceSummary) => {
  const billed = summary.statuses.completed.amount + summary.statuses.pending.amount;
  return billed > 0 ? Math.round((summary.statuses.completed.amount / billed) * 100) : 0;
};

/* ───────── Added with the website's newer payment form ───────── */

/** How a payment was paid: the named method when one was chosen ("FAJR Bkash"), otherwise the general kind */
export const paymentMethodText = (payment: { paymentMethod?: string; paymentMethodName?: string }) => payment.paymentMethodName || methodLabel(payment.paymentMethod);

/** A named payment method a super admin created ("FAJR Bkash"), as GET /api/finance/payment-methods returns it */
export interface PaymentMethodOption {
  _id: string;
  name: string;
  category: PaymentMethod;
  accountNumber?: string;
  isActive: boolean;
}

/** The three student statuses the payment form can set; "paused" and "discontinued" are older spellings of two of them */
export const STUDENT_STATUS_CHOICES = ["active", "pause", "discontinue"] as const;
export type StudentStatusChoice = (typeof STUDENT_STATUS_CHOICES)[number];
export const STUDENT_STATUS_CHOICE_LABELS: Record<StudentStatusChoice, string> = { active: "Active", pause: "Pause", discontinue: "Discontinue" };

/** Which of the three a stored student status is, or "" for any other status (inactive, completed, ...) */
export function studentStatusChoice(status?: string | null): StudentStatusChoice | "" {
  if (status === "active") return "active";
  if (status === "pause" || status === "paused") return "pause";
  if (status === "discontinue" || status === "discontinued") return "discontinue";
  return "";
}

/** A completed payment switches such a student back to Active (unless the form says otherwise) */
export const isDormantStudent = (student?: { status?: string; isActive?: boolean } | null) => Boolean(student) && (student?.status === "inactive" || student?.isActive === false);

/**
 * How one amount paid for several months is divided, one part per month in order. With a monthly fee each month is
 * filled up to the fee before the next one starts and the last month takes whatever is left; without one the amount
 * is shared equally. A part of 0 means the amount does not reach that month.
 */
export function splitAcrossMonths(total: number, count: number, monthlyFee = 0): number[] {
  if (count <= 1) return [total];
  const paisa = Math.round(total * 100);
  const fee = Math.round(monthlyFee * 100);
  const parts: number[] = [];
  let left = paisa;
  const equalShare = Math.floor(paisa / count);
  for (let i = 0; i < count; i++) {
    const part = i === count - 1 ? left : fee > 0 ? Math.min(fee, left) : equalShare;
    parts.push(part);
    left -= part;
  }
  return parts.map((part) => part / 100);
}

/** The academy-time day of a moment as "YYYY-MM-DD" (today when nothing is given); "" for a bad date */
export function academyDay(value?: string | Date | null): string {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** "November 2026" → sort key 202610, for keeping chosen months in calendar order */
export function billingMonthOrder(month: string): number {
  const key = monthKeyFromName(month);
  if (!key) return 0;
  const [y, m] = key.split("-").map(Number);
  return y * 12 + (m - 1);
}

/** A month the student already has a payment for (GET /api/payments?monthsOnly=true&studentId=) */
export interface BilledMonthInfo {
  month: string;
  status?: string;
  amount?: number;
}
