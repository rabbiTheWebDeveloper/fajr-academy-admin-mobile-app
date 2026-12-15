// Mirrors the website's src/lib/attendance-config.ts: shared by the HR attendance list page and its API.
// Days are Asia/Dhaka days (UTC+6), as in /api/attendance.
//
// One difference from the website file: the helpers that turn a date into words (monthLabel, dayLabel, longDay,
// dhakaClock) are written without the phone's locale data, so every phone prints exactly the text the website does.
import type { RoleCount } from "@/screens/hr/lib/hr-config";

/** Permission module (see PERMISSION_MODULES) that lets a role open the attendance list. */
export const HR_ATTENDANCE_MODULE = "hr-attendance";

export const ATTENDANCE_STATE_FILTERS = ["all", "working", "completed", "missing-checkout"] as const;
export type AttendanceStateFilter = (typeof ATTENDANCE_STATE_FILTERS)[number];

/**
 * working: checked in today and not out yet. completed: checked in and out.
 * missing-checkout: checked in on an earlier day and never checked out, so no hours were counted.
 */
export type AttendanceState = Exclude<AttendanceStateFilter, "all">;

export const STATE_LABELS: Record<AttendanceState, string> = {
  working: "Working",
  completed: "Completed",
  "missing-checkout": "No check-out",
};

export const ATTENDANCE_PAGE_SIZE = 25;
export const ATTENDANCE_MAX_PAGE_SIZE = 100;

/** One check-in or check-out. The raw coordinate fields and the IP address are never sent; the position is only in the map link. */
export interface AttendanceEvent {
  time: string;
  /** Local clock time as stored, e.g. "09:15 AM" */
  timeString: string;
  address: string;
  area: string;
  mapUrl: string;
  /** GPS accuracy in metres */
  accuracy: number | null;
}

export interface AttendanceEmployee {
  _id: string;
  fullName: string;
  role: string;
  avatar: string;
  employeeId: string;
  designation: string;
  isActive: boolean;
}

/** One person on one day. `employee` is null if the account was deleted. */
export interface AttendanceRow {
  _id: string;
  dateString: string;
  checkIn: AttendanceEvent | null;
  checkOut: AttendanceEvent | null;
  workingMinutes: number;
  state: AttendanceState;
  notes: string;
  employee: AttendanceEmployee | null;
  /** Who made the record: the employee at check-in, or HR (added it, or corrected it afterwards) */
  source: AttendanceSource;
  /** Set when HR touched the record: who, when and why. Empty for an employee's own untouched day. */
  editedByName: string;
  editedAt: string | null;
  editReason: string;
  /** The record's updatedAt (ISO, with milliseconds). Edits and deletes must send it back, so a change made meanwhile is never overwritten. */
  version: string;
}

export type AttendanceSource = "employee" | "hr-added" | "hr-edited";

/** One person over a month. */
export interface EmployeeAttendanceRow {
  employee: AttendanceEmployee;
  days: number;
  /** Only completed days add up: a day without a check-out has no hours */
  minutes: number;
  completedDays: number;
  missingCheckouts: number;
  lastDate: string | null;
  lastCheckIn: string;
  lastCheckOut: string;
  /** Their state today, or null if they have no record for today */
  todayState: AttendanceState | null;
  /** The month's working days, attended, leave and missed days (see attendance-calendar.ts) */
  counts: MonthCounts;
}

export interface AttendanceOverview {
  month: string;
  today: string;
  activeEmployees: number;
  roles: RoleCount[];
  /** Today, whatever month is on screen */
  presentToday: number;
  workingNow: number;
  /** The month on screen */
  daysLogged: number;
  employeesWithRecords: number;
  missingCheckouts: number;
  totalMinutes: number;
  /** How the month's days are counted, so the page and the PDF can say so in words */
  rules: CountingRules;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AttendanceListData {
  items: AttendanceRow[];
  pagination: Pagination;
  overview: AttendanceOverview;
}

export interface EmployeeSummaryData {
  items: EmployeeAttendanceRow[];
  pagination: Pagination;
  overview: AttendanceOverview;
  /** What the signed-in person may change, so the page shows only the buttons that will work */
  viewer: HrViewer;
}

// ── The PDF report ───────────────────────────────────────────────────────────

/** The most one PDF carries. Beyond this the report is partial and says so, rather than freezing the browser. */
export const REPORT_MAX_RECORDS = 10_000;
export const REPORT_MAX_EMPLOYEES = 1_000;

/** The daily log (every check-in and check-out) or the one-line-per-person summary, as on the two tabs. */
export type ReportView = "daily" | "employees";

/** Every record of a month, oldest day first. `total` is how many match; `truncated` means `items` stops short of it. */
export interface DailyReportData {
  month: string;
  items: AttendanceRow[];
  total: number;
  truncated: boolean;
}

export interface EmployeeReportData {
  month: string;
  items: EmployeeAttendanceRow[];
  total: number;
  truncated: boolean;
  rules: CountingRules;
}

// ── Counting a month's days ──────────────────────────────────────────────────

/**
 * The first day that counts for everyone. Employees started recording attendance on 2026-10-19, which was a partial
 * go-live day (the first check-in was in the evening), so counting begins the day after. Days before this are never
 * "missed". Change it here, in one place, if the rule changes.
 */
export const ATTENDANCE_COUNT_FROM = "2026-10-20";

/** Weekday numbers (0 = Sunday ... 6 = Saturday) that are the weekly day off: Friday. */
export const WEEKLY_OFF_DAYS: readonly number[] = [5];

/**
 * What one day of a month is, for one person. Exactly one applies to each day:
 * present (has a record), leave (a working day on leave, no record), missed (a counted past working day with nothing),
 * pending (today, not in yet), upcoming (a counted working day still to come), off (weekly off),
 * nobody-in (a past working day on which nobody recorded anything, so it is not held against anyone),
 * not-counted (before counting began for this person, or an inactive account).
 */
export type DayKind = "present" | "leave" | "missed" | "pending" | "upcoming" | "off" | "nobody-in" | "not-counted";

/** Why a day was not counted, for the words in the modal. */
export type NotCountedWhy = "inactive" | "before-start" | "before-joining";

/**
 * A person's month. Total = attended + leave + missed + pending + toCome, always. `extra` is days with a record that
 * are not among the counted days (a worked Friday, a day nobody else recorded, a day before counting began).
 * When nothing is counted for the person (inactive account, or the month is before counting began) `counted` is false
 * and the four figures are null: a dash, never a reassuring 0.
 */
export interface MonthCounts {
  counted: boolean;
  totalDays: number | null;
  attended: number | null;
  leave: number | null;
  missed: number | null;
  pending: number;
  toCome: number;
  extra: number;
}

/** How days are counted, sent with the lists so the screen and the PDF can explain themselves. */
export interface CountingRules {
  weeklyOffDays: number[];
  countFrom: string;
  /** The Dhaka day the answer was made */
  today: string;
  /** Working days of the month before today on which nobody recorded anything (not held against anyone) */
  quietDays: string[];
}

// ── What HR may change ───────────────────────────────────────────────────────

export const LEAVE_TYPES = ["sick", "casual", "annual", "emergency", "maternity", "paternity", "earned", "unpaid"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  sick: "Sick",
  casual: "Casual",
  annual: "Annual",
  emergency: "Emergency",
  maternity: "Maternity",
  paternity: "Paternity",
  earned: "Earned",
  unpaid: "Unpaid",
};

/** Limits on what HR types and on which dates it may write. */
export const HR_LIMITS = {
  reasonMax: 300,
  noteMax: 300,
  employeeIdMax: 40,
  designationMax: 80,
  /** HR may add or leave dates this many days back from today */
  daysBack: 400,
  /** and leave may be planned this many days ahead */
  daysAhead: 400,
  leaveMaxSpan: 366,
} as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

/** What the signed-in person may do on the attendance pages. */
export interface HrViewer {
  /** Correct a day's times, edit a leave entry */
  canUpdate: boolean;
  /** Add a missing day, add leave */
  canCreate: boolean;
  /** Delete a day, delete a leave entry */
  canDelete: boolean;
  /** Edit Employee ID, blood group and designation (hr-employees Update) */
  canEditProfile: boolean;
  /** See blood group, department and the ID card (hr-employees Read) */
  canSeeCard: boolean;
}

/** One leave entry: an inclusive range of Dhaka days. */
export interface LeaveEntry {
  _id: string;
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  /** Only sent to people who may change leave */
  reason: string | null;
  /** How many days of this entry count as leave in the month shown */
  daysInMonth: number;
  createdByName: string;
  /** The entry's updatedAt (ISO with milliseconds): sent back with an edit or delete */
  version: string;
}

/** The person as the modal and the ID card need them. bloodGroup and department are null without hr-employees Read. */
export interface EmployeeCardData {
  _id: string;
  fullName: string;
  role: string;
  avatar: string;
  employeeId: string;
  designation: string;
  department: string | null;
  bloodGroup: string | null;
  isActive: boolean;
}

/** One day of the month in the modal. */
export interface MonthDay {
  date: string;
  weekday: number;
  kind: DayKind;
  /** True when the day is one of the counted working days */
  counted: boolean;
  notCountedWhy: NotCountedWhy | null;
  /** The record of that day, when there is one */
  record: AttendanceRow | null;
  /** The leave entry covering the day (working days only), when there is one */
  leave: { _id: string; leaveType: LeaveType } | null;
}

/** Everything the modal shows about one person and one month. */
export interface EmployeeMonthData {
  employee: EmployeeCardData;
  month: string;
  rules: CountingRules;
  counts: MonthCounts;
  /** Hours worked, in minutes (completed days) */
  minutes: number;
  noCheckout: number;
  days: MonthDay[];
  leaves: LeaveEntry[];
  viewer: HrViewer;
  /** True when this is the signed-in person's own record and they are not an admin: nobody edits their own attendance */
  selfLocked: boolean;
}

// ── Days and months ──────────────────────────────────────────────────────────

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad2 = (value: number) => String(value).padStart(2, "0");

export const isMonth = (value: unknown): value is string => typeof value === "string" && MONTH_PATTERN.test(value);
export const isDateString = (value: unknown): value is string => typeof value === "string" && DATE_PATTERN.test(value);

/** "YYYY-MM-DD" of the Dhaka calendar day that `now` falls on. */
export const dhakaDate = (now: Date = new Date()) => new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);

/** "09:15 AM", the Dhaka clock time of an instant. */
export const dhakaClock = (time: Date) => {
  const clock = new Date(time.getTime() + DHAKA_OFFSET_MS);
  const hours24 = clock.getUTCHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${pad2(hours12)}:${pad2(clock.getUTCMinutes())} ${hours24 < 12 ? "AM" : "PM"}`;
};

export function stateOf(status: string, dateString: string, today: string): AttendanceState {
  if (status === "completed") return "completed";
  return dateString < today ? "missing-checkout" : "working";
}

/** "2026-10" moved by `by` months. */
export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

export function daysInMonth(month: string): number {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
}

/** "October 2026" */
export const monthLabel = (month: string) => {
  const [year, number] = month.split("-").map(Number);
  return `${MONTHS[number - 1] ?? ""} ${year}`.trim();
};

/** "Thu, Oct 29" */
export const dayLabel = (dateString: string) => {
  const [year, number, day] = dateString.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, number - 1, day)).getUTCDay();
  return `${WEEKDAYS_SHORT[weekday] ?? ""}, ${(MONTHS[number - 1] ?? "").slice(0, 3)} ${day}`;
};

/** "October 29, 2026" */
export const longDay = (dateString: string) => {
  const [year, number, day] = dateString.split("-").map(Number);
  return `${MONTHS[number - 1] ?? ""} ${day}, ${year}`;
};

/** 452 becomes "7h 32m". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  return `${hours}h ${String(rest).padStart(2, "0")}m`;
}

/** Hours per completed day, or a dash when there is no completed day. */
export const averageDay = (row: Pick<EmployeeAttendanceRow, "minutes" | "completedDays">) =>
  row.completedDays ? formatMinutes(row.minutes / row.completedDays) : "—";
