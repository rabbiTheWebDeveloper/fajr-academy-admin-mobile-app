/**
 * Copy of the website's src/components/dashboard/teacher-schedule/time-utils.ts, plus `dayWindow` from
 * src/lib/teacher-slots.ts (with WORK_START / WORK_END from src/lib/teacher-slot-shared.ts).
 *
 * Changed for the phone: "today" is the academy's weekday (Bangladesh time), not the phone's, and the
 * website's getInitials is left out (the kit's Avatar draws initials itself).
 */
import { academyDayIndex } from "@/lib/format";

export const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
export type DayKey = (typeof DAY_KEYS)[number];

export const DAY_LABELS: Record<DayKey, { short: string; long: string }> = {
  sunday: { short: "Sun", long: "Sunday" },
  monday: { short: "Mon", long: "Monday" },
  tuesday: { short: "Tue", long: "Tuesday" },
  wednesday: { short: "Wed", long: "Wednesday" },
  thursday: { short: "Thu", long: "Thursday" },
  friday: { short: "Fri", long: "Friday" },
  saturday: { short: "Sat", long: "Saturday" },
};

/** The free-teacher finder's quick hours run over the server's fixed 08:00 – 22:00 hourly grid */
export const DAY_START_MINS = 8 * 60;
export const DAY_END_MINS = 22 * 60;

export function todayKey(): DayKey {
  return DAY_KEYS[academyDayIndex()];
}

export function isDayKey(value: string): value is DayKey {
  return (DAY_KEYS as readonly string[]).includes(value);
}

const parseCache = new Map<string, number>();
/** Accepts "HH:MM", "H:MM AM" or "H:MM PM" and returns minutes from midnight. */
export function parseTimeToMins(timeStr: string | undefined | null): number {
  if (!timeStr) return 0;
  const cached = parseCache.get(timeStr);
  if (cached !== undefined) return cached;
  const str = String(timeStr).trim().toUpperCase();
  const isPM = str.includes("PM");
  const isAM = str.includes("AM");
  const clean = str.replace(/(AM|PM)/g, "").trim();
  const [hRaw, mRaw] = clean.split(":");
  let h = parseInt(hRaw || "0", 10);
  const m = parseInt(mRaw || "0", 10);
  if (Number.isNaN(h)) h = 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  const result = h * 60 + (Number.isNaN(m) ? 0 : m);
  parseCache.set(timeStr, result);
  return result;
}

export function minsToDisplay(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, "0")} ${period}`;
}

export function minsToHHMM(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "14:00" → "2:00 PM"; already-12h strings are returned untouched. */
export function fmt12(time: string | undefined | null): string {
  if (!time) return "TBD";
  const str = time.trim().toUpperCase();
  if (str.includes("AM") || str.includes("PM")) return str;
  return minsToDisplay(parseTimeToMins(str));
}

export function formatDuration(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** 480 -> "8 AM", 870 -> "2:30 PM": short labels under a timeline */
export function hourLabel(mins: number): string {
  const full = minsToDisplay(mins);
  return full.replace(":00 ", " ");
}

/* ───────── from src/lib/teacher-slots.ts / teacher-slot-shared.ts ───────── */

export const WORK_START = 8 * 60;
export const WORK_END = 22 * 60;

/**
 * The hours a teacher's day is drawn over: 08:00 to 22:00, widened by whole hours to reach the teacher's earliest
 * and latest class. Many classes start long before 08:00 (about 40% in the live data), so a fixed day would hide them.
 */
export function dayWindow(bookings: { startMins: number; endMins: number }[]): { windowStart: number; windowEnd: number } {
  let windowStart = WORK_START;
  let windowEnd = WORK_END;
  for (const b of bookings) {
    windowStart = Math.min(windowStart, Math.floor(b.startMins / 60) * 60);
    windowEnd = Math.max(windowEnd, Math.ceil(b.endMins / 60) * 60);
  }
  return { windowStart: Math.max(0, windowStart), windowEnd: Math.min(1440, windowEnd) };
}
