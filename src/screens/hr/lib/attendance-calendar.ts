// Mirrors the website's src/lib/attendance-calendar.ts: how a month's days are counted for one person. Pure: no
// browser, no database. The server does the counting; the app uses the day arithmetic and the rules in words.
//
// One difference from the website file: shortDay is written without the phone's locale data (see attendance-config.ts).
import {
  ATTENDANCE_COUNT_FROM,
  WEEKLY_OFF_DAYS,
  daysInMonth,
  type CountingRules,
  type DayKind,
  type MonthCounts,
  type NotCountedWhy,
} from "@/screens/hr/lib/attendance-config";

const DAY_MS = 86_400_000;
const utc = (dateString: string) => Date.parse(`${dateString}T00:00:00Z`);

/** True for a real calendar day written YYYY-MM-DD: 2026-02-30 and 2026-13-01 are not. */
export function isRealDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = utc(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** The day `by` days after (or before, if negative) `dateString`. */
export const addDays = (dateString: string, by: number) => new Date(utc(dateString) + by * DAY_MS).toISOString().slice(0, 10);

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY_MS);

/** 0 = Sunday ... 6 = Saturday. */
export const weekdayOf = (dateString: string) => new Date(utc(dateString)).getUTCDay();

export const isWeeklyOff = (dateString: string) => WEEKLY_OFF_DAYS.includes(weekdayOf(dateString));

/** Every day of "YYYY-MM", in order. */
export function monthDays(month: string): string[] {
  return Array.from({ length: daysInMonth(month) }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
}

export interface LeaveRange {
  fromDate: string;
  toDate: string;
}

export interface MonthInput {
  /** "YYYY-MM" */
  month: string;
  /** The Dhaka day it is now */
  today: string;
  isActive: boolean;
  /** The Dhaka day the account was created, or null when unknown */
  createdDay: string | null;
  /** Days of this month on which the person has an attendance record */
  recordDays: ReadonlySet<string>;
  /** The person's leave entries (inclusive ranges); any that do not touch the month are ignored */
  leaves: readonly LeaveRange[];
  /** Days of this month on which anyone recorded their own attendance. A past working day not in here is "nobody in". */
  activeDays: ReadonlySet<string>;
  /** Overrides ATTENDANCE_COUNT_FROM (for tests) */
  countFrom?: string;
}

export interface DayClass {
  date: string;
  weekday: number;
  kind: DayKind;
  /** True when the day is one of the counted working days (it adds to Total days) */
  counted: boolean;
  notCountedWhy: NotCountedWhy | null;
  /** True when a leave entry covers the day, whatever else the day is */
  leaveCovered: boolean;
}

export interface MonthClass {
  days: DayClass[];
  counts: MonthCounts;
  /** The first day counted for this person, or null when nothing is counted */
  windowStart: string | null;
}

const covers = (leave: LeaveRange, date: string) => leave.fromDate <= date && date <= leave.toDate;

/**
 * Sorts every day of the month into exactly one kind (the first rule that fits):
 *  1. the person has a record                            -> present
 *  2. a weekly off day                                   -> off
 *  3. before counting began for this person / inactive   -> not-counted
 *  4. a past day on which nobody recorded anything       -> nobody-in
 *  5. covered by leave                                   -> leave
 *  6. today                                              -> pending
 *  7. a day still to come                                -> upcoming
 *  8. a past day                                         -> missed
 * Counted days are the working days from the person's start that are not "nobody-in" days. Present days that are not
 * counted days are "extra". Total = attended + leave + missed + pending + toCome for every person and month.
 */
export function classifyMonth(input: MonthInput): MonthClass {
  const { month, today, isActive, createdDay, recordDays, leaves, activeDays } = input;
  const countFrom = input.countFrom ?? ATTENDANCE_COUNT_FROM;
  const dates = monthDays(month);
  const monthFirst = dates[0];
  const monthLast = dates[dates.length - 1];

  // The day of joining is a partial day, so the person's own counting starts the day after the account was made
  const personStart = createdDay ? addDays(createdDay, 1) : monthFirst;
  const windowStart = [monthFirst, countFrom, personStart].reduce((later, day) => (later > day ? later : day));
  const hasWindow = isActive && windowStart <= monthLast;

  const days: DayClass[] = dates.map((date) => {
    const off = isWeeklyOff(date);
    const leaveCovered = leaves.some((leave) => covers(leave, date));
    const quiet = date < today && !activeDays.has(date);
    const inWindow = hasWindow && date >= windowStart;
    const counted = !off && inWindow && !quiet;

    let kind: DayKind;
    let notCountedWhy: NotCountedWhy | null = null;
    if (recordDays.has(date)) kind = "present";
    else if (off) kind = "off";
    else if (!inWindow) {
      kind = "not-counted";
      notCountedWhy = !isActive ? "inactive" : date < countFrom ? "before-start" : "before-joining";
    } else if (quiet) kind = "nobody-in";
    else if (leaveCovered) kind = "leave";
    else if (date === today) kind = "pending";
    else if (date > today) kind = "upcoming";
    else kind = "missed";

    return { date, weekday: weekdayOf(date), kind, counted, notCountedWhy, leaveCovered };
  });

  const countOf = (kind: DayKind) => days.filter((day) => day.counted && day.kind === kind).length;
  const extra = days.filter((day) => day.kind === "present" && !day.counted).length;
  const counted = hasWindow;

  const counts: MonthCounts = counted
    ? {
        counted: true,
        totalDays: days.filter((day) => day.counted).length,
        attended: countOf("present"),
        leave: countOf("leave"),
        missed: countOf("missed"),
        pending: countOf("pending"),
        toCome: countOf("upcoming"),
        extra,
      }
    : { counted: false, totalDays: null, attended: null, leave: null, missed: null, pending: 0, toCome: 0, extra };

  return { days, counts, windowStart: hasWindow ? windowStart : null };
}

/**
 * Working days of the month before today on which nobody recorded anything. They are not held against anybody; the
 * page lists them so HR can see which days were skipped. Days before counting began are not listed.
 */
export function quietDaysOf(month: string, today: string, activeDays: ReadonlySet<string>, countFrom: string = ATTENDANCE_COUNT_FROM): string[] {
  return monthDays(month).filter((date) => date >= countFrom && date < today && !isWeeklyOff(date) && !activeDays.has(date));
}

export function countingRules(month: string, today: string, activeDays: ReadonlySet<string>): CountingRules {
  return { weeklyOffDays: [...WEEKLY_OFF_DAYS], countFrom: ATTENDANCE_COUNT_FROM, today, quietDays: quietDaysOf(month, today, activeDays) };
}

/**
 * For each leave entry, how many days of the month it accounts for as leave. A day covered by several entries is
 * counted once, for the earliest entry in the list, so the entries add up to the Leave figure.
 */
export function leaveDaysPerEntry(days: readonly DayClass[], leaves: readonly LeaveRange[]): number[] {
  const perEntry = leaves.map(() => 0);
  for (const day of days) {
    if (!day.counted || day.kind !== "leave") continue;
    const index = leaves.findIndex((leave) => covers(leave, day.date));
    if (index >= 0) perEntry[index] += 1;
  }
  return perEntry;
}

/** Inclusive length of a leave range in calendar days (a single day is 1). */
export const rangeLength = (leave: LeaveRange) => daysBetween(leave.fromDate, leave.toDate) + 1;

/** True when the two inclusive ranges share at least one day. */
export const rangesOverlap = (a: LeaveRange, b: LeaveRange) => a.fromDate <= b.toDate && b.fromDate <= a.toDate;

/** True when the range holds at least one working day (a leave made only of Fridays counts nothing). */
export function hasWorkingDay(leave: LeaveRange): boolean {
  for (let date = leave.fromDate; date <= leave.toDate; date = addDays(date, 1)) if (!isWeeklyOff(date)) return true;
  return false;
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Oct 29" */
const shortDay = (dateString: string) => {
  const date = new Date(utc(dateString));
  return `${MONTHS_SHORT[date.getUTCMonth()] ?? ""} ${date.getUTCDate()}`;
};

/** The rules in plain words, built from the live values, for the page, the modal and the PDF. */
export function describeCounting(rules: CountingRules, month: string): string[] {
  const off = rules.weeklyOffDays.map((day) => WEEKDAY_NAMES[day]).join(" and ");
  const lines = [
    `${off || "No day"} ${rules.weeklyOffDays.length > 1 ? "are" : "is"} the weekly day off. Counting starts on ${shortDay(rules.countFrom)}, ${new Date(utc(rules.countFrom)).getUTCFullYear()}, the day after employees began recording attendance, or the day after an account was created if that is later.`,
    "Total days = the working days counted in the month. Attended = counted days with a check-in. Leave = counted days on recorded leave. Missed = counted working days up to yesterday with no check-in and no leave. Today is never missed. Attended + Leave + Missed + today + days still to come = Total days.",
    "Extra days are check-ins on a weekly day off or on a day that is not counted.",
  ];
  if (rules.quietDays.length > 0) {
    lines.push(`Not counted for anyone, because nobody checked in: ${rules.quietDays.map(shortDay).join(", ")}.`);
  }
  if (month < rules.countFrom.slice(0, 7)) lines.push(`Nothing is counted before ${shortDay(rules.countFrom)}, ${rules.countFrom.slice(0, 4)}, so earlier months show a dash.`);
  lines.push("Inactive accounts show a dash for the counted figures.");
  return lines;
}
