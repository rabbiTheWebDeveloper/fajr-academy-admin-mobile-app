import { academyClock } from "@/lib/format";

/* ───────────────────────── Types (as GET /api/reports/teacher-activity returns them) ───────────────────────── */

export interface ReportRow {
  serial: number;
  /** The teacher's database id */
  teacherIdStr: string;
  teacherName: string;
  /** The teacher's code ("TCH-…"), or "—" */
  teacherId: string;
  avatar: string;
  /** "—" when the teacher has no phone number */
  phoneNumber: string;
  status: string;
  totalDays: number;
  activeDays: number;
  missingDays: number;
  totalClasses: number;
  completedClasses: number;
  remainingClasses: number;
  missingClasses: number;
  scheduledClasses: number;
  inProgressClasses: number;
  cancelledClasses: number;
  dayWiseClass: number;
  averageClass: number;
  classPercentage: number;
  studentAttendance: number;
  studentAbsent: number;
  attendancePercentage: number;
  activelyPercentage: number;
}

export interface ReportSummary {
  totalClasses: number;
  completedClasses: number;
  remainingClasses: number;
  scheduledClasses: number;
  inProgressClasses: number;
  cancelledClasses: number;
  studentAttendance: number;
  studentAbsent: number;
  totalTeachers: number;
  activeTeachers: number;
}

export interface ReportReply {
  success: boolean;
  data?: ReportRow[];
  summary?: ReportSummary;
}

export type SortField = "name-asc" | "name-desc" | "total-desc" | "total-asc" | "completed-desc" | "remaining-desc" | "attendance-desc" | "active-days-desc";

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "name-asc", label: "Teacher name (A → Z)" },
  { value: "name-desc", label: "Teacher name (Z → A)" },
  { value: "total-desc", label: "Highest total classes" },
  { value: "total-asc", label: "Lowest total classes" },
  { value: "completed-desc", label: "Most completed classes" },
  { value: "remaining-desc", label: "Most remaining classes" },
  { value: "attendance-desc", label: "Highest attendance %" },
  { value: "active-days-desc", label: "Most active days" },
];

/** The report's totals line (the website's table footer and KPI cards) */
export interface ReportTotals {
  totalDays: number;
  totalClasses: number;
  completed: number;
  remaining: number;
  scheduled: number;
  inProgress: number;
  activeDays: number;
  present: number;
  absent: number;
  completionRate: number;
  attendanceRate: number;
  /** Classes per day over the month, two decimals */
  averagePerDay: string;
}

/* ───────────────────────── Logic (copied from the website's reports page) ───────────────────────── */

/** Sorts the rows the way the chosen option says and numbers them again from 1 */
export function sortReportRows(raw: ReportRow[], sortBy: SortField): ReportRow[] {
  const data = [...raw];
  switch (sortBy) {
    case "name-asc":
      data.sort((a, b) => (a.teacherName || "").localeCompare(b.teacherName || ""));
      break;
    case "name-desc":
      data.sort((a, b) => (b.teacherName || "").localeCompare(a.teacherName || ""));
      break;
    case "total-desc":
      data.sort((a, b) => b.totalClasses - a.totalClasses || b.completedClasses - a.completedClasses);
      break;
    case "total-asc":
      data.sort((a, b) => a.totalClasses - b.totalClasses);
      break;
    case "completed-desc":
      data.sort((a, b) => b.completedClasses - a.completedClasses || b.totalClasses - a.totalClasses);
      break;
    case "remaining-desc":
      data.sort((a, b) => b.remainingClasses - a.remainingClasses);
      break;
    case "attendance-desc":
      data.sort((a, b) => b.attendancePercentage - a.attendancePercentage);
      break;
    case "active-days-desc":
      data.sort((a, b) => b.activeDays - a.activeDays);
      break;
    default:
      data.sort((a, b) => b.totalClasses - a.totalClasses);
  }
  return data.map((row, i) => ({ ...row, serial: i + 1 }));
}

const sum = (rows: ReportRow[], pick: (row: ReportRow) => number) => rows.reduce((acc, row) => acc + (pick(row) || 0), 0);

/** The month's totals: the server's summary, falling back to adding up the rows (as the website does) */
export function buildTotals(rows: ReportRow[], summary: ReportSummary | undefined): ReportTotals {
  const s = summary;
  // With no rows the website falls back to today's day of the month
  const totalDays = rows.length > 0 ? rows[0].totalDays : academyClock().getUTCDate();
  const totalClasses = s?.totalClasses || sum(rows, (r) => r.totalClasses);
  const completed = s?.completedClasses || sum(rows, (r) => r.completedClasses);
  const remaining = s?.remainingClasses || sum(rows, (r) => r.remainingClasses);
  const scheduled = s?.scheduledClasses || sum(rows, (r) => r.scheduledClasses);
  const inProgress = s?.inProgressClasses || sum(rows, (r) => r.inProgressClasses);
  const activeDays = sum(rows, (r) => r.activeDays);
  const present = s?.studentAttendance || sum(rows, (r) => r.studentAttendance);
  const absent = s?.studentAbsent || sum(rows, (r) => r.studentAbsent);
  const attendance = present + absent;
  return {
    totalDays,
    totalClasses,
    completed,
    remaining,
    scheduled,
    inProgress,
    activeDays,
    present,
    absent,
    completionRate: totalClasses > 0 ? Math.round((completed / totalClasses) * 100) : 0,
    attendanceRate: attendance > 0 ? Math.round((present / attendance) * 100) : 0,
    averagePerDay: totalDays > 0 ? (totalClasses / totalDays).toFixed(2) : "0.00",
  };
}

/** A real phone number to call, or null for the server's "—" placeholder */
export function dialable(phone?: string): string | null {
  return phone && /\d/.test(phone) ? phone : null;
}
