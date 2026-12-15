/**
 * Reply shapes of the two schedule routes, as the website's teacher-schedule components type them
 * (src/components/dashboard/teacher-schedule/types.ts and ScheduleBrowser.tsx).
 */
import type { DayKey } from "@/screens/teacher-ops/lib/time-utils";

/* ───────── GET /api/admin/teachers/schedule/availability ───────── */

export interface BookingItem {
  _id: string;
  source: "schedule" | "session";
  /** Which selected day the booking is on (multi-day searches) */
  day?: DayKey;
  startMins: number;
  endMins: number;
  startTime: string;
  endTime: string;
  studentName: string | null;
  studentId: string | null;
  studentPhone: string | null;
  courseTitle: string | null;
  type: "live" | "recorded" | "hybrid";
}

export interface AvailabilityTeacherBase {
  _id: string;
  teacherId: string;
  fullName: string;
  designation: string;
  avatar: string;
  phone: string;
  email: string;
  category: { _id: string; name: string } | null;
  classesOnDay: number;
  busyMinsOnDay: number;
  untimedClasses: number;
}

export interface FreeTeacher extends AvailabilityTeacherBase {
  isFreeAllDay: boolean;
  freeFromMins: number;
  freeUntilMins: number;
  freeFrom: string;
  freeUntil: string;
  freeWindowMins: number;
  nextClass: BookingItem | null;
}

export interface BusyTeacher extends AvailabilityTeacherBase {
  conflicts: BookingItem[];
  busyDays?: DayKey[];
  freeDays?: DayKey[];
  nextFreeAtMins: number;
  nextFreeAt: string;
}

export interface HourlySlot {
  startMins: number;
  endMins: number;
  start: string;
  label: string;
  freeCount: number;
  busyCount: number;
}

export interface AvailabilityResponse {
  success: boolean;
  message?: string;
  day: DayKey;
  days?: DayKey[];
  slot: { start: string; end: string; startMins: number; endMins: number; label: string };
  summary: { totalTeachers: number; freeCount: number; busyCount: number };
  free: FreeTeacher[];
  busy: BusyTeacher[];
  hourly: HourlySlot[];
  categories: { _id: string; name: string }[];
  generatedAt: string;
}

/* ───────── GET /api/admin/teachers/schedule ───────── */

export interface StudentRef {
  _id: string;
  fullName: string;
  studentId?: string;
  phone?: string;
}

export interface CourseRef {
  _id: string;
  title: string;
}

export interface ScheduleItem {
  _id: string;
  dayOfWeek: string;
  daysList?: string[];
  startTime: string;
  endTime: string;
  startMins?: number;
  endMins?: number;
  type?: "live" | "recorded" | "hybrid";
  student?: StudentRef | null;
  course?: CourseRef | null;
}

export interface FreeGap {
  startMins: number;
  endMins: number;
  startTime: string;
  endTime: string;
  durationMins: number;
}

export interface TeacherRow {
  _id: string;
  teacherId: string;
  fullName: string;
  designation: string;
  avatar?: string;
  /** "male" / "female", or "" when not recorded; the photo rule needs it because this route sends every photo */
  gender?: string;
  status: string;
  email?: string;
  phone?: string;
  category?: { _id: string; name: string } | null;
  schedules: ScheduleItem[];
  displayedSchedules: ScheduleItem[];
  dayBreakdown?: Record<string, ScheduleItem[]>;
  totalScheduledClasses: number;
  totalStudentCount: number;
  totalBusyHours: number;
  totalFreeMins: number;
  totalFreeHours: number;
  freeGaps: FreeGap[];
  workloadLevel: "light" | "moderate" | "heavy";
}

export interface ScheduleResponse {
  success: boolean;
  message?: string;
  teachers: TeacherRow[];
  summary: { totalTeachers: number; totalClasses: number; avgClassesPerTeacher: string | number; availableTeachersCount: number } | null;
  pagination: { page: number; limit: number; totalTeachers: number; totalPages: number };
}

export type DayFilter = "all" | DayKey;
