// The teacher salary report's shapes, filter choices and the pure rules for reading it, shared by the Salary
// Reports screen and its PDF / Excel exports.
//
// Mirrors the website's src/lib/salary-report.ts. Only the parts the page uses are here: the server-side query
// reading and report building (parseReportQuery, resolveScope, monthFilter, buildSalaryReport) run on the
// website's API, which sends the finished report. The month and money wording is written out by hand instead of
// through the browser's Intl, so every phone prints exactly what the website prints.
import { MONTH_NAMES, MONTH_SHORT, academyClock } from "@/lib/format";
import { groupIndian } from "@/screens/finance/lib/plain-format";

export type ReportView = "all" | "month";
export type PeriodPreset = "all" | "last3" | "last6" | "year" | "custom";
/** "due" = anything still unpaid (partly paid or nothing paid); the other three are the teacher statuses below */
export type StatusFilter = "all" | "paid" | "due" | "partial" | "pending";
export type RecordStatus = "paid" | "pending";
export type TeacherStatus = "paid" | "partial" | "pending";
export type SortKey = "total" | "due" | "name" | "id";

export const PERIOD_PRESETS: readonly PeriodPreset[] = ["all", "last3", "last6", "year", "custom"];
export const STATUS_FILTERS: readonly StatusFilter[] = ["all", "paid", "due", "partial", "pending"];
/** In one month a teacher has one record, so "partly paid" cannot happen there */
export const MONTH_STATUS_FILTERS: readonly StatusFilter[] = ["all", "paid", "due"];

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  all: "All months",
  last3: "Last 3 months",
  last6: "Last 6 months",
  year: "This year",
  custom: "Custom range",
};

export const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: "All statuses",
  paid: "Fully paid",
  due: "Has dues",
  partial: "Partly paid",
  pending: "Nothing paid yet",
};

export const TEACHER_STATUS_LABELS: Record<TeacherStatus, string> = { paid: "Paid", partial: "Partly paid", pending: "Due" };
export const RECORD_STATUS_LABELS: Record<RecordStatus, string> = { paid: "Paid", pending: "Due" };

/** In menu order; the report is listed by name A–Z unless another order is picked */
export const SORT_LABELS: Record<SortKey, string> = {
  name: "Name (A–Z)",
  total: "Highest salary",
  due: "Most due",
  id: "Teacher ID",
};

export const DEFAULT_SORT: SortKey = "name";

/** Longest search text the API accepts */
export const SEARCH_MAX = 100;

// ── Shapes ───────────────────────────────────────────────────────────────────

export interface ReportTeacher {
  _id: string;
  fullName: string;
  teacherId: string;
  designation: string;
  email: string;
  phone: string;
  avatar: string;
  /** "active", "terminated", ... as the teacher record says */
  status: string;
}

/** One salary record: what a teacher earned in one month */
export interface SalaryMonth {
  _id: string;
  /** "YYYY-MM" */
  month: string;
  salaryType: string;
  /** A fixed monthly amount, or the percentage of student fees for per-student salaries */
  baseValue: number;
  totalStudents: number;
  totalStudentFees: number;
  /** The salary recorded for the month in Salary Processing (calculatedAmount), which is what gets paid */
  amount: number;
  bonus: number;
  deduction: number;
  status: RecordStatus;
  paidAt: string | null;
  invoiceId: string | null;
  notes: string;
}

export interface TeacherRow {
  teacher: ReportTeacher;
  /** Oldest month first */
  months: SalaryMonth[];
  total: number;
  paid: number;
  due: number;
  paidCount: number;
  dueCount: number;
  status: TeacherStatus;
}

export interface MonthTotal {
  month: string;
  teachers: number;
  total: number;
  paid: number;
  due: number;
}

export interface ReportSummary {
  teachers: number;
  records: number;
  total: number;
  paid: number;
  due: number;
  paidRecords: number;
  dueRecords: number;
  students: number;
  /** Records whose teacher no longer exists; they are not counted anywhere */
  skippedRecords: number;
}

/** The months the report covers, as the server resolved them. `from`/`to` are null for "all months". */
export interface ReportScope {
  view: ReportView;
  period: PeriodPreset;
  month: string | null;
  from: string | null;
  to: string | null;
}

export interface SalaryReportData {
  scope: ReportScope;
  /** Every month that has salary records, oldest first (for the month pickers) */
  availableMonths: string[];
  /** The months that appear in this report, oldest first */
  months: string[];
  monthTotals: MonthTotal[];
  /** By teacher name, A–Z */
  rows: TeacherRow[];
  summary: ReportSummary;
}

export interface SalaryReportResponse {
  success: true;
  data: SalaryReportData;
}

// ── Ordering ─────────────────────────────────────────────────────────────────

/** A to Z, ignoring capitals, with numbers in their natural order ("Hamza 3" before "Hamza 22") */
const byName = (a: TeacherRow, b: TeacherRow) => a.teacher.fullName.localeCompare(b.teacher.fullName, "en", { sensitivity: "base", numeric: true });

/** The rows in the order picked on screen; ties fall back to the name, so the order never jumps between loads. */
export function sortRows(rows: TeacherRow[], key: SortKey): TeacherRow[] {
  const sorted = [...rows];
  switch (key) {
    case "due":
      return sorted.sort((a, b) => b.due - a.due || b.total - a.total || byName(a, b));
    case "name":
      return sorted.sort((a, b) => byName(a, b) || a.teacher.teacherId.localeCompare(b.teacher.teacherId));
    case "id":
      return sorted.sort((a, b) => a.teacher.teacherId.localeCompare(b.teacher.teacherId, "en", { numeric: true }) || byName(a, b));
    default:
      return sorted.sort((a, b) => b.total - a.total || byName(a, b));
  }
}

// ── Words and numbers ────────────────────────────────────────────────────────

const monthParts = (month: string) => {
  const [year, number] = month.split("-").map(Number);
  return { year, index: Math.min(11, Math.max(0, (number || 1) - 1)) };
};

/** "October 2026" */
export const monthLabel = (month: string) => {
  const { year, index } = monthParts(month);
  return `${MONTH_NAMES[index]} ${year}`;
};

/** "21,000" or "12,34,567.5" with lakh grouping, as used in Bangladesh (the same grouping as the Accounts pages) */
export function formatAmount(amount: number): string {
  const value = groupIndian(Math.abs(amount), 2);
  return `${amount < 0 ? "-" : ""}${value}`;
}

/** "৳21,000" */
export const formatTaka = (amount: number) => `${amount < 0 ? "-" : ""}৳${formatAmount(Math.abs(amount))}`;

/** "Oct 2026" */
export const shortMonthLabel = (month: string) => {
  const { year, index } = monthParts(month);
  return `${MONTH_SHORT[index]} ${year}`;
};

/** "Oct", or "Oct 2026" when the months on screen run over more than one year */
export const chipMonthLabel = (month: string, withYear: boolean) => (withYear ? shortMonthLabel(month) : MONTH_SHORT[monthParts(month).index]);

/** "October" */
export const monthNameOnly = (month: string) => MONTH_NAMES[monthParts(month).index];

/** "8 Nov 2026" on the Dhaka calendar */
export function dateLabel(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const d = academyClock(date);
  return `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** True when the months run over more than one calendar year, so month names alone would be ambiguous */
export const spansYears = (months: string[]) => new Set(months.map((m) => m.slice(0, 4))).size > 1;

export interface BreakdownItem {
  month: string;
  /** "July" within one year, "Jul 2026" when the report spans years */
  label: string;
  amount: number;
  status: RecordStatus;
}

/** A teacher's months, oldest first, labelled the way the report reads them: "July 21,000, August 5,000, ..." */
export function monthBreakdown(row: Pick<TeacherRow, "months">, withYear: boolean): BreakdownItem[] {
  return row.months.map((m) => ({ month: m.month, label: withYear ? shortMonthLabel(m.month) : monthNameOnly(m.month), amount: m.amount, status: m.status }));
}

/** "July 21,000, August 5,000 (due)" */
export function breakdownText(row: Pick<TeacherRow, "months">, withYear: boolean): string {
  return monthBreakdown(row, withYear)
    .map((item) => `${item.label} ${formatAmount(item.amount)}${item.status === "paid" ? "" : " (due)"}`)
    .join(", ");
}

export function salaryTypeLabel(type: string): string {
  if (type === "monthly") return "Fixed monthly";
  if (type === "per-student-percentage") return "Per-student %";
  return type || "—";
}

/** How the month's salary was set: "৳21,000 fixed" or "45% of ৳49,000 fees". `money` lets the PDF print without the ৳ sign. */
export function rateText(m: Pick<SalaryMonth, "salaryType" | "baseValue" | "totalStudentFees">, money: (n: number) => string = formatTaka): string {
  if (m.salaryType === "per-student-percentage") return `${formatAmount(m.baseValue)}% of ${money(m.totalStudentFees)} fees`;
  return `${money(m.baseValue)} fixed`;
}

/** "+৳2,000 bonus · −৳500 deduction", or "" when there is neither */
export function adjustmentText(m: Pick<SalaryMonth, "bonus" | "deduction">, money: (n: number) => string = formatTaka): string {
  return [m.bonus > 0 && `+${money(m.bonus)} bonus`, m.deduction > 0 && `-${money(m.deduction)} deduction`].filter(Boolean).join(" · ");
}

/** Share of the total already paid, as a whole percentage (0 when there is nothing to pay) */
export const paidShare = (paid: number, total: number) => (total > 0 ? Math.round((paid / total) * 100) : 0);

/** "All months (June 2026 – October 2026)", "August 2026 – October 2026", "October 2026" */
export function scopeLabel(scope: ReportScope, months: string[]): string {
  if (scope.view === "month") return scope.month ? monthLabel(scope.month) : "No month";
  const range = (from: string, to: string) => (from === to ? monthLabel(from) : `${monthLabel(from)} – ${monthLabel(to)}`);
  if (!scope.from && !scope.to) return months.length > 0 ? `All months (${range(months[0], months[months.length - 1])})` : "All months";
  if (scope.from && scope.to) return range(scope.from, scope.to);
  return scope.from ? `From ${monthLabel(scope.from)}` : `Up to ${monthLabel(scope.to as string)}`;
}

/** The filters in words for the exported files; the period is printed separately */
export function describeFilters(input: { status: StatusFilter; search: string; view: ReportView }): string[] {
  const words: string[] = [];
  if (input.status !== "all") words.push(`Status: ${input.view === "month" && input.status === "due" ? "Due" : STATUS_FILTER_LABELS[input.status]}`);
  if (input.search) words.push(`Search: "${input.search}"`);
  return words;
}

/** "Fajr-Salary-Report_2026-10.pdf", "..._2026-08_to_2026-10.xlsx", "..._all-months.pdf" */
export function reportFileName(scope: ReportScope, extension: "pdf" | "xlsx"): string {
  let part = "all-months";
  if (scope.view === "month" && scope.month) part = scope.month;
  else if (scope.from && scope.to) part = scope.from === scope.to ? scope.from : `${scope.from}_to_${scope.to}`;
  else if (scope.from) part = `from_${scope.from}`;
  else if (scope.to) part = `to_${scope.to}`;
  return `Fajr-Salary-Report_${part}.${extension}`;
}
