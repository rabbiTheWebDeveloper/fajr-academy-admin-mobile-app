// Mirrors the website's src/lib/attendance-report.ts: what the attendance page asks the report endpoint for, and how
// the PDF arranges the answer.
//
// Differences from the website file, all because of where the code runs:
//  - reportParams returns a plain object (the app's API client builds the query string from it);
//  - pdfText / hasUnprintable are left out: the phone's PDF engine draws every script, so nothing becomes "?";
//  - names are sorted with a plain comparison when the phone has no Intl.Collator.
import {
  STATE_LABELS,
  longDay,
  type AttendanceEmployee,
  type AttendanceRow,
  type AttendanceStateFilter,
  type EmployeeAttendanceRow,
  type MonthCounts,
  type ReportView,
} from "@/screens/hr/lib/attendance-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";

/** The filters on screen (the same shape as the filter bar's). */
export interface ReportFilters {
  search: string;
  /** "all" or a role exactly as stored */
  role: string;
  state: AttendanceStateFilter;
  /** One day of the month, or "" for the whole month */
  date: string;
  /** Only this person's records */
  focus: { id: string; name: string } | null;
}

/**
 * The query that asks for what the screen shows. The state, day and person filters belong to the daily log
 * only: the by-employee tab hides them, so they must not narrow its report even if they were set on the other tab.
 */
export function reportParams(view: ReportView, month: string, filters: ReportFilters): Record<string, string> {
  const params: Record<string, string> = { view, month };
  if (filters.search) params.search = filters.search;
  if (filters.role !== "all") params.role = filters.role;
  if (view === "daily") {
    if (filters.date) params.date = filters.date;
    if (filters.focus) params.userId = filters.focus.id;
    if (filters.state !== "all") params.state = filters.state;
  }
  return params;
}

/** The filters in words, for the top of the report. Empty when everything is shown. */
export function describeFilters(view: ReportView, filters: ReportFilters): string[] {
  const parts: string[] = [];
  if (filters.role !== "all") parts.push(`Role: ${roleLabel(filters.role)}`);
  if (filters.search) parts.push(`Search: "${filters.search}"`);
  if (view === "daily") {
    if (filters.focus) parts.push(`Person: ${filters.focus.name || "one employee"}`);
    if (filters.date) parts.push(`Day: ${longDay(filters.date)}`);
    if (filters.state !== "all") parts.push(`Status: ${STATE_LABELS[filters.state]}`);
  }
  return parts;
}

export const reportFileName = (view: ReportView, month: string) => `attendance-${month}-${view === "daily" ? "daily" : "by-employee"}.pdf`;

/** One of a month's counted figures as the words shown: a dash when nothing is counted for the person (an inactive account, or a month before counting began), never a 0. */
export const countText = (counts: Pick<MonthCounts, "counted">, value: number | null) => (counts.counted && value !== null ? String(value) : "—");

export const personName = (employee: AttendanceEmployee | null) => (employee ? employee.fullName.trim() || "Unnamed user" : "Deleted account");

// ── One person's block in the daily report ───────────────────────────────────

export interface EmployeeGroup {
  /** The employee's id, or "deleted" for records whose account no longer exists */
  key: string;
  employee: AttendanceEmployee | null;
  /** Oldest day first */
  records: AttendanceRow[];
  days: number;
  /** Completed days only: a day without a check-out has no hours */
  minutes: number;
  missingCheckouts: number;
}

export interface ReportTotals {
  people: number;
  days: number;
  minutes: number;
  missingCheckouts: number;
}

/**
 * The totals of the by-employee report. Attended, missed and leave add up the people who have a figure and are null when
 * nobody does (printed as a dash, not as 0). Total days is not added up: it is the same calendar for everyone.
 */
export interface EmployeeReportTotals extends ReportTotals {
  attended: number | null;
  missed: number | null;
  leave: number | null;
}

const collator = typeof Intl !== "undefined" && typeof Intl.Collator === "function" ? new Intl.Collator("en", { sensitivity: "accent" }) : null;
const compareNames = (a: string, b: string) => (collator ? collator.compare(a, b) : a.toLowerCase().localeCompare(b.toLowerCase()));

const byDay = (a: AttendanceRow, b: AttendanceRow) =>
  a.dateString.localeCompare(b.dateString) || (a.checkIn?.time ?? "").localeCompare(b.checkIn?.time ?? "") || a._id.localeCompare(b._id);

/** The records of every person together, people in name order (deleted accounts last), each person's days oldest first. */
export function groupByEmployee(rows: AttendanceRow[]): EmployeeGroup[] {
  const groups = new Map<string, EmployeeGroup>();
  for (const row of rows) {
    const key = row.employee?._id ?? "deleted";
    let group = groups.get(key);
    if (!group) {
      group = { key, employee: row.employee, records: [], days: 0, minutes: 0, missingCheckouts: 0 };
      groups.set(key, group);
    }
    group.records.push(row);
    group.days += 1;
    if (row.state === "completed") group.minutes += row.workingMinutes;
    if (row.state === "missing-checkout") group.missingCheckouts += 1;
  }

  const list = [...groups.values()];
  for (const group of list) group.records.sort(byDay);
  return list.sort((a, b) => Number(a.employee === null) - Number(b.employee === null) || compareNames(personName(a.employee), personName(b.employee)) || a.key.localeCompare(b.key));
}

export function dailyTotals(groups: EmployeeGroup[]): ReportTotals {
  return {
    people: groups.length,
    days: groups.reduce((sum, group) => sum + group.days, 0),
    minutes: groups.reduce((sum, group) => sum + group.minutes, 0),
    missingCheckouts: groups.reduce((sum, group) => sum + group.missingCheckouts, 0),
  };
}

/** The sum of the figures that exist, or null when none does. */
function sumKnown(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length > 0 ? known.reduce((sum, value) => sum + value, 0) : null;
}

export function employeeTotals(rows: EmployeeAttendanceRow[]): EmployeeReportTotals {
  return {
    people: rows.length,
    days: rows.reduce((sum, row) => sum + row.days, 0),
    minutes: rows.reduce((sum, row) => sum + row.minutes, 0),
    missingCheckouts: rows.reduce((sum, row) => sum + row.missingCheckouts, 0),
    attended: sumKnown(rows.map((row) => row.counts.attended)),
    missed: sumKnown(rows.map((row) => row.counts.missed)),
    leave: sumKnown(rows.map((row) => row.counts.leave)),
  };
}
