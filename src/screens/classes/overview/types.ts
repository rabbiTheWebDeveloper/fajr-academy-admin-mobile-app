import { absoluteUrl } from "@/api/client";
import { DAY_NAMES, MONTH_SHORT, academyClock, academyDateKey, academyInstant, minutesToTime24, timeToMinutes } from "@/lib/format";
import type { Tone } from "@/theme/palette";
import type { IconName } from "@/ui";

/* ───────────────────────── Types (as GET /api/admin/classes and /realtime return them) ───────────────────────── */

export type MainTab = "live" | "scheduled" | "teachers";
export type ViewMode = "day" | "month";
export type TypeFilter = "all" | "regular" | "retake" | "makeup";
export type StatusFilter = "all" | "scheduled" | "in-progress" | "completed" | "cancelled";
export type ListLayout = "cards" | "compact";

export interface SessionCourse {
  _id: string;
  title?: string;
  courseId?: string;
  level?: string;
  thumbnail?: string;
}

export interface SessionStudent {
  _id: string;
  fullName?: string;
  studentId?: string;
  avatar?: string;
  phone?: string;
}

export interface SessionTeacher {
  _id: string;
  fullName?: string;
  teacherId?: string;
  avatar?: string;
  phone?: string;
  designation?: string;
  status?: string;
}

export interface ClassSession {
  _id: string;
  classId?: string;
  dayOfWeek?: string;
  startTime?: string;
  endTime?: string;
  duration?: number;
  status: string;
  studentAttendance?: string;
  startedAt?: string | null;
  endedAt?: string | null;
  actualDuration?: number | null;
  notes?: string;
  topic?: string;
  meetLink?: string | null;
  classType?: string;
  createdAt?: string;
  /** Populated objects; null when the course or student was deleted since */
  course?: SessionCourse | null;
  student?: SessionStudent | null;
  /** Populated on live and scheduled classes; a bare id inside a teacher's own session list */
  teacher?: SessionTeacher | string | null;
}

export interface TeacherRow {
  _id: string;
  teacherId?: string;
  fullName?: string;
  designation?: string;
  avatar?: string;
  status?: string;
  phone?: string;

  monthlyTotal?: number;
  monthlyCompleted?: number;
  monthlyRemaining?: number;
  monthlyScheduled?: number;
  monthlyInProgress?: number;
  monthlyCancelled?: number;
  monthlyPresent?: number;
  monthlyAbsent?: number;
  monthlyNotMarked?: number;

  todayTotal?: number;
  todayCompleted?: number;
  todayRemaining?: number;
  todayScheduled?: number;
  todayInProgress?: number;
  todayCancelled?: number;
  todayPresent?: number;
  todayAbsent?: number;
  todayNotMarked?: number;

  totalClasses?: number;
  presentCount?: number;
  absentCount?: number;
  completedCount?: number;
  scheduledCount?: number;
  inProgressCount?: number;

  sessions?: ClassSession[];
  todayClasses?: ClassSession[];
}

export interface Summary {
  monthlyTotalClasses?: number;
  monthlyCompleted?: number;
  monthlyRemaining?: number;
  monthlyScheduled?: number;
  monthlyInProgress?: number;
  monthlyCancelled?: number;
  monthlyPresent?: number;
  monthlyAbsent?: number;
  activeTeachersMonth?: number;

  todayTotalClasses?: number;
  todayCompleted?: number;
  todayRemaining?: number;
  todayScheduled?: number;
  todayInProgress?: number;
  todayCancelled?: number;
  todayPresent?: number;
  todayAbsent?: number;
  activeTeachersToday?: number;

  totalTeachers?: number;
}

export interface ClassesReply {
  success: boolean;
  message?: string;
  date?: string;
  month?: string;
  viewMode?: string;
  dayName?: string;
  teachers?: TeacherRow[];
  liveClasses?: ClassSession[];
  scheduledClasses?: ClassSession[];
  summary?: Summary;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

export interface RealtimeReply {
  success: boolean;
  serverTime?: string;
  liveClasses?: ClassSession[];
  scheduledClasses?: ClassSession[];
  counts?: { inProgress?: number; scheduled?: number; completedToday?: number };
}

/** The live and scheduled lists on show: from the full load or from the latest quick sync, whichever came last */
export interface RealtimeState {
  live: ClassSession[];
  scheduled: ClassSession[];
  /** Set by a quick sync only: it overrides today's in-progress / scheduled counts of the summary */
  counts: { inProgress?: number; scheduled?: number } | null;
}

/** The figures the KPI tiles and the three metric cards show for the period in force */
export interface DisplayedStats {
  total: number;
  completed: number;
  remaining: number;
  scheduled: number;
  inProgress: number;
  present: number;
  absent: number;
  completionRate: number;
  remainingRate: number;
  attendanceTotal: number;
  attendanceRate: number;
  totalTeachers: number;
  activeTeachersMonth: number;
  activeTeachersToday: number;
}

/* ───────────────────────── Constants ───────────────────────── */

/** Teachers per page (the website's LIMIT) */
export const LIMIT = 10;

/** Seconds between quick syncs the person can choose from */
export const SYNC_INTERVALS = [10, 15, 30] as const;

export const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "regular", label: "Regular" },
  { value: "retake", label: "Retake" },
  { value: "makeup", label: "Make-up" },
];

export const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "scheduled", label: "Scheduled" },
  { value: "in-progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

/** A translucent white wash for chips and pills that sit on the dark gradient bars */
export const GLASS = "rgba(255,255,255,0.14)";

/* ───────────────────────── Looks (the website's statusConfig / attendanceBadge / levelBadge / classTypeBadge) ───────────────────────── */

export interface Look {
  label: string;
  tone: Tone;
  icon: IconName;
}

export function statusLook(status?: string): Look {
  switch (status) {
    case "scheduled":
      return { label: "Scheduled", tone: "primary", icon: "clock" };
    case "in-progress":
      return { label: "In Progress", tone: "warning", icon: "play" };
    case "completed":
      return { label: "Completed", tone: "success", icon: "check-square" };
    case "cancelled":
      return { label: "Cancelled", tone: "danger", icon: "x-circle" };
    case "paused":
      return { label: "Paused", tone: "violet", icon: "minus-circle" };
    default:
      return { label: status || "Unknown", tone: "neutral", icon: "alert-circle" };
  }
}

export function attendanceLook(attendance?: string): Look {
  switch (attendance) {
    case "present":
      return { label: "Present", tone: "success", icon: "check-circle" };
    case "absent":
      return { label: "Absent", tone: "danger", icon: "x-circle" };
    default:
      return { label: "Not Marked", tone: "neutral", icon: "minus-circle" };
  }
}

export function levelTone(level?: string): Tone {
  switch (level?.toLowerCase()) {
    case "beginner":
      return "success";
    case "intermediate":
      return "primary";
    case "advanced":
      return "violet";
    default:
      return "neutral";
  }
}

export function classTypeLook(type?: string): { label: string; tone: Tone } {
  switch (type?.toLowerCase()) {
    case "retake":
      return { label: "Retake Class", tone: "warning" };
    case "makeup":
      return { label: "Make-up Class", tone: "violet" };
    default:
      return { label: "Regular Class", tone: "primary" };
  }
}

/* ───────────────────────── Helpers ───────────────────────── */

const pad2 = (n: number) => String(n).padStart(2, "0");

export function capitalize(value?: string | null): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

export function avatarUri(src?: string | null): string | null {
  return src ? absoluteUrl(src) : null;
}

/** The populated teacher of a class (null when the reply only carries an id) */
export function sessionTeacher(cls: ClassSession): SessionTeacher | null {
  return cls.teacher && typeof cls.teacher === "object" ? cls.teacher : null;
}

/**
 * The number WhatsApp wants: digits only, with Bangladesh's country code in front of a local
 * 11-digit mobile number (the website's getWhatsAppUrl).
 */
export function whatsAppNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (/^01[3-9]\d{8}$/.test(digits)) digits = `88${digits}`;
  return digits;
}

/** 3725 -> "1h 02m 05s"; 125 -> "02m 05s" (the live timer of a running class) */
export function formatElapsedSeconds(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${pad2(m)}m ${pad2(s)}s`;
  return `${pad2(m)}m ${pad2(s)}s`;
}

/**
 * Seconds a running class has been going: from the moment the teacher started it, or, when the server has
 * no start stamp, from its scheduled start time today (academy time).
 */
export function elapsedSeconds(cls: ClassSession, nowMs: number): number {
  if (cls.startedAt) {
    const started = new Date(cls.startedAt).getTime();
    if (Number.isFinite(started)) return Math.max(0, Math.floor((nowMs - started) / 1000));
  }
  const startMinutes = timeToMinutes(cls.startTime);
  if (startMinutes === null) return 0;
  const scheduled = academyInstant(academyDateKey(nowMs), minutesToTime24(startMinutes)).getTime();
  return Math.max(0, Math.floor((nowMs - scheduled) / 1000));
}

export interface CountdownInfo {
  label: string;
  isSoon: boolean;
  isOverdue: boolean;
  isNow: boolean;
}

/**
 * How far a scheduled class is from its start time. Class times are academy wall-clock times, so the
 * comparison is made against the academy's clock, not the phone's.
 */
export function getCountdownInfo(startTime: string | undefined, now: Date): CountdownInfo {
  if (!startTime) return { label: "Scheduled", isSoon: false, isOverdue: false, isNow: false };
  const startMinutes = timeToMinutes(startTime);
  if (startMinutes === null) return { label: `Scheduled: ${startTime}`, isSoon: false, isOverdue: false, isNow: false };

  const clock = academyClock(now);
  const nowSeconds = clock.getUTCHours() * 3600 + clock.getUTCMinutes() * 60 + clock.getUTCSeconds();
  const diffMins = Math.round((startMinutes * 60 - nowSeconds) / 60);

  if (diffMins > 60) {
    return { label: `Starts in ${Math.floor(diffMins / 60)}h ${diffMins % 60}m`, isSoon: false, isOverdue: false, isNow: false };
  }
  if (diffMins > 10) return { label: `Starts in ${diffMins} mins`, isSoon: false, isOverdue: false, isNow: false };
  if (diffMins > 0) return { label: `Starting soon: in ${diffMins} min${diffMins > 1 ? "s" : ""}`, isSoon: true, isOverdue: false, isNow: false };
  if (diffMins >= -15) return { label: "Ready to start (class time now)", isSoon: true, isOverdue: false, isNow: true };
  return { label: `Scheduled time passed (${Math.abs(diffMins)}m ago)`, isSoon: false, isOverdue: true, isNow: false };
}

/** The tone of a scheduled class's countdown strip */
export function countdownTone(info: CountdownInfo): Tone {
  if (info.isNow) return "success";
  if (info.isSoon) return "warning";
  if (info.isOverdue) return "neutral";
  return "primary";
}

/** "10:30 AM", "02:15 PM" or "14:00" -> minutes from midnight (the website's LiveClassCountdown parser) */
export function parseTimeToMinutes(timeStr?: string): number {
  if (!timeStr) return 0;
  const str = timeStr.trim().toUpperCase();
  const isPM = str.includes("PM");
  const isAM = str.includes("AM");
  const clean = str.replace(/(AM|PM)/g, "").trim();
  const parts = clean.split(":");
  let hours = parseInt(parts[0] || "0", 10);
  const minutes = parseInt(parts[1] || "0", 10);
  if (isPM && hours < 12) hours += 12;
  if (isAM && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

/** The live / scheduled lists narrowed by class type and by a search over student, teacher, course and class ID */
export function filterSessions(list: ClassSession[], type: TypeFilter, search: string): ClassSession[] {
  const q = search.trim() ? search.toLowerCase() : "";
  if (type === "all" && !q) return list;
  return list.filter((cls) => {
    if (type !== "all" && cls.classType !== type) return false;
    if (!q) return true;
    const studentName = cls.student?.fullName?.toLowerCase() || "";
    const studentId = cls.student?.studentId?.toLowerCase() || "";
    const teacherName = sessionTeacher(cls)?.fullName?.toLowerCase() || "";
    const courseTitle = cls.course?.title?.toLowerCase() || "";
    const classId = cls.classId?.toLowerCase() || "";
    return studentName.includes(q) || studentId.includes(q) || teacherName.includes(q) || courseTitle.includes(q) || classId.includes(q);
  });
}

/** The academy's clock with seconds: "2:30:15 PM" */
export function clockWithSeconds(at: Date | number): string {
  const clock = academyClock(at);
  const h24 = clock.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(clock.getUTCMinutes())}:${pad2(clock.getUTCSeconds())} ${h24 >= 12 ? "PM" : "AM"}`;
}

/** "Friday, Nov 13, 2026" in academy time */
export function longDate(at: Date | number): string {
  const clock = academyClock(at);
  return `${DAY_NAMES[clock.getUTCDay()]}, ${MONTH_SHORT[clock.getUTCMonth()]} ${clock.getUTCDate()}, ${clock.getUTCFullYear()}`;
}

/** The KPI figures for the chosen period, worked out exactly as the website does */
export function buildDisplayedStats(summary: Summary, viewMode: ViewMode, liveCount: number, scheduledCount: number): DisplayedStats {
  const month = viewMode === "month";
  const total = (month ? summary.monthlyTotalClasses : summary.todayTotalClasses) ?? 0;
  const completed = (month ? summary.monthlyCompleted : summary.todayCompleted) ?? 0;
  const remaining = (month ? summary.monthlyRemaining : summary.todayRemaining) ?? 0;
  const scheduled = scheduledCount > 0 ? scheduledCount : ((month ? summary.monthlyScheduled : summary.todayScheduled) ?? 0);
  const inProgress = liveCount > 0 ? liveCount : ((month ? summary.monthlyInProgress : summary.todayInProgress) ?? 0);
  const present = (month ? summary.monthlyPresent : summary.todayPresent) ?? 0;
  const absent = (month ? summary.monthlyAbsent : summary.todayAbsent) ?? 0;
  const attendanceTotal = present + absent;
  return {
    total,
    completed,
    remaining,
    scheduled,
    inProgress,
    present,
    absent,
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    remainingRate: total > 0 ? Math.round((remaining / total) * 100) : 0,
    attendanceTotal,
    attendanceRate: attendanceTotal > 0 ? Math.round((present / attendanceTotal) * 100) : 0,
    totalTeachers: summary.totalTeachers ?? 0,
    activeTeachersMonth: summary.activeTeachersMonth ?? 0,
    activeTeachersToday: summary.activeTeachersToday ?? 0,
  };
}
